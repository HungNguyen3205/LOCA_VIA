import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, Logger, NotFoundException,
  type OnModuleDestroy, type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CampaignTarget, FoodAutomationOverview, FoodCampaign, StudioQueueEvent, StudioQueueJob, StudioQueueKind } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { digest, identifyUrl, identity, searchKey, storageAllowed } from '../collector/collector-policy';
import { CollectorService } from '../collector/collector.service';
import { FetchPolicyError } from '../collector/website-provider';
import { FoodExtractionService } from '../extraction/extraction.service';
import type { CampaignDto, CampaignToggleDto, QueueCampaignDto, QueueExtractionDto } from './food-automation.dto';
import { FoodRecheckService } from './food-recheck.service';

const campaigns = `id,name,area,keyword_ids AS "keywordIds",targets,interval_minutes AS "intervalMinutes", enabled,
  next_run_at AS "nextRunAt",last_queued_at AS "lastQueuedAt",updated_at AS "updatedAt",revision`;
const queue = `id,campaign_id AS "campaignId",kind,attempts,state,result_code AS "resultCode",created_at AS "createdAt",
  updated_at AS "updatedAt",next_at AS "nextAt",payload->>'label' AS label,
  source_id AS "sourceId",collector_job_id AS "collectorJobId",extraction_job_id AS "extractionJobId",scheduled`;
const maxAttempts = 3;
const boundedInteger = (raw: unknown, fallback: number, min: number, max: number) => {
  const value = Number(raw);
  return raw != null && raw !== '' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
};
type Queued = StudioQueueJob & { actorId: string; payload: { area?: string; target?: CampaignTarget; keywordIds?: string[] } };
type Outcome = { state: 'completed' | 'blocked' | 'failed'; code: string; retry?: boolean; collectorId?: string; sourceId?: string; extractionId?: string };

@Injectable()
export class FoodAutomationService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private ticking = false;
  private running?: Promise<unknown>;
  private nextScan = 0;
  private readonly logger = new Logger(FoodAutomationService.name);
  private readonly schedulerEnabled: boolean;
  private readonly webPerDay: number;
  private readonly aiPerDay: number;
  private readonly concurrency: number;
  private readonly webPerMinute: number;
  private readonly areas: string[];

  constructor(private readonly db: Db, config: ConfigService, private readonly collector: CollectorService,
    private readonly ai: FoodExtractionService, private readonly rechecks: FoodRecheckService,
  ) {
    this.schedulerEnabled = config.get('FOOD_STUDIO_SCHEDULER_ENABLED') === 'true';
    this.webPerDay = boundedInteger(config.get('FOOD_STUDIO_WEB_DAILY_JOBS'),20,0,100);
    this.aiPerDay = boundedInteger(config.get('FOOD_STUDIO_AI_DAILY_JOBS'),6,0,30);
    this.concurrency = boundedInteger(config.get('FOOD_STUDIO_WORKER_CONCURRENCY'),1,1,2);
    this.webPerMinute = boundedInteger(config.get('FOOD_STUDIO_WEB_JOBS_PER_MINUTE'),2,1,6);
    this.areas = [...new Set((config.get<string>('FOOD_STUDIO_APPROVED_AREAS') || 'Đà Nẵng').split(',')
      .map((area) => area.trim()).filter((area) => area.length >= 2 && area.length <= 100))].slice(0,30);
  }

  onModuleInit() {
    if (this.schedulerEnabled) this.timer = setInterval(() => {
      if (this.ticking) return;
      this.ticking = true;
      this.running = this.tick().catch(() => this.logger.warn('FOOD_STUDIO_SCHEDULER_CYCLE_FAILED'))
        .finally(() => { this.ticking = false; });
    },30_000);
    this.timer?.unref();
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  async overview(): Promise<FoodAutomationOverview> {
    const [lists,jobs,events,used,keywords,rechecks] = await Promise.all([
      this.db.query<FoodCampaign>(`SELECT ${campaigns} FROM studio_collection_campaigns ORDER BY updated_at DESC LIMIT 100`),
      this.db.query<StudioQueueJob>(`SELECT ${queue} FROM studio_collection_queue WHERE intake_run_id IS NULL ORDER BY
        CASE state WHEN 'running' THEN 0 WHEN 'queued' THEN 1 ELSE 2 END,updated_at DESC LIMIT 120`),
      this.db.query<StudioQueueEvent>(`SELECT a.queue_id AS "queueId",a.action,a.code,a.created_at AS at
        FROM studio_collection_activity a JOIN studio_collection_queue q ON q.id=a.queue_id WHERE q.intake_run_id IS NULL ORDER BY a.id DESC LIMIT 60`),
      this.usage(),this.collector.keywords(),this.rechecks.list(),
    ]);
    return { schedulerEnabled: this.schedulerEnabled, aiConfigured: this.ai.capabilities().configured,
      budgets: { webPerDay: this.webPerDay, aiPerDay: this.aiPerDay, webUsedToday: used.web, aiUsedToday: used.ai, workerConcurrency:this.concurrency },
      areas:this.areas, providers:this.collector.providers(),keywords,campaigns:lists,queue:jobs,events,rechecks };
  }

  async save(data: CampaignDto, actor: string, id?: string) {
    if (id && data.revision === undefined) throw new BadRequestException('FOOD_CAMPAIGN_REVISION_REQUIRED');
    const name = data.name.trim();
    const area = this.areas.find((entry) => searchKey(entry) === searchKey(data.area));
    if (name.length < 3 || !area) throw new BadRequestException('FOOD_CAMPAIGN_AREA_NOT_APPROVED');
    const targets = data.targets.map((target) => {
      const url = target.url.trim();
      const ref = identifyUrl(url,target.platform==='rss');
      const rights = target.rights;
      if (!ref || ref.platform !== target.platform || rights.reference !== 'allowed' || !rights.basis?.trim()) {
        throw new BadRequestException('FOOD_CAMPAIGN_TARGET_INVALID');
      }
      if ((target.platform==='website' || target.platform==='rss') && !storageAllowed(rights)) {
        throw new BadRequestException('STORAGE_PERMISSION_REQUIRED');
      }
      return { platform:target.platform,url,rights };
    });
    const keys = targets.map((target) => identity(identifyUrl(target.url,target.platform==='rss')!));
    if (new Set(keys).size !== targets.length) throw new BadRequestException('FOOD_CAMPAIGN_DUPLICATE_TARGET');
    return this.db.tx(async (c) => {
      const keywords = await this.db.query<{ id: string }>(
        `SELECT id FROM collector_keywords WHERE id=ANY($1::uuid[]) AND active`, [data.keywordIds], c,
      );
      if (keywords.length !== data.keywordIds.length) throw new BadRequestException('FOOD_CAMPAIGN_KEYWORD_INACTIVE');
      const values = [name,area,data.keywordIds,JSON.stringify(targets),data.intervalMinutes ?? null,actor];
      if (!id) {
        const created = await this.db.one<FoodCampaign>(
          `INSERT INTO studio_collection_campaigns(name,area,keyword_ids,targets,interval_minutes,created_by,updated_by)
          VALUES($1,$2,$3,$4,$5,$6,$6) RETURNING ${campaigns}`,values,c,
        );
        return created!;
      }
      await this.lockCampaign(id,data.revision,c);
      await this.cancelCampaignJobs(id,false,c);
      return (await this.db.one<FoodCampaign>(
        `UPDATE studio_collection_campaigns SET name=$1,area=$2,keyword_ids=$3,targets=$4,interval_minutes=$5,
        enabled=false,next_run_at=NULL,updated_by=$6,updated_at=now(),revision=revision+1
        WHERE id=$7 RETURNING ${campaigns}`,[...values,id],c,
      ))!;
    });
  }

  async toggle(id: string, dto: CampaignToggleDto, actor: string) {
    return this.db.tx(async (c) => {
      const campaign = await this.lockCampaign(id,dto.revision,c);
      if (dto.enabled && (!campaign.intervalMinutes || !campaign.targets.some((target) =>
        (target.platform==='website'||target.platform==='rss') && storageAllowed(target.rights)))) {
        throw new ConflictException('FOOD_SCHEDULE_REQUIRES_WEB_TARGET_AND_INTERVAL');
      }
      if (!dto.enabled) await this.cancelCampaignJobs(id,true,c);
      return (await this.db.one<FoodCampaign>(
        `UPDATE studio_collection_campaigns SET enabled=$2,next_run_at=CASE WHEN $2
          THEN now()+make_interval(mins=>interval_minutes) ELSE NULL END,updated_by=$3,updated_at=now(),revision=revision+1
        WHERE id=$1 RETURNING ${campaigns}`,[id,dto.enabled,actor],c,
      ))!;
    });
  }

  async enqueueCampaign(id: string, dto: QueueCampaignDto, actor: string) {
    return this.db.tx(async (c) => {
      const campaign = await this.lockCampaign(id,undefined,c);
      return { added: await this.queueCampaign(c,campaign,dto.kind,actor,'manual:'+dto.requestId,false) };
    });
  }

  async enqueueExtraction(dto: QueueExtractionDto, actor: string) {
    if (!this.ai.capabilities().configured || this.aiPerDay === 0) throw new ConflictException('AI_NOT_CONFIGURED');
    return this.db.tx(async (c) => {
      let added = 0;
      const skipped: string[] = [];
      for (const id of dto.sourceIds) {
        const allowed = await this.db.one(
          `SELECT 1 FROM collector_sources WHERE id=$1 AND studio_source_usable(document,false)
          AND document#>>'{rights,ai}'='allowed' AND coalesce((document->>'providerAiRestricted')::boolean,false)=false`,[id],c,
        );
        if (!allowed) { skipped.push(id); continue; }
        added += Number(await this.insert(c,null,'extract',id,'ai:'+dto.requestId+':'+id,{label:id},actor,false,id));
      }
      return { added, skipped };
    });
  }

  async run(confirmAi: boolean, actor: string) {
    if (confirmAi && (!this.ai.capabilities().configured || this.aiPerDay === 0)) throw new ConflictException('AI_NOT_CONFIGURED');
    const claimed = await this.claim(confirmAi,false,actor);
    await Promise.all(claimed.map((job) => this.execute(job)));
    return { processed: claimed.length };
  }

  async cancel(id: string, actor: string) {
    return this.db.tx(async (c) => {
      const changed = await this.db.one(
        "UPDATE studio_collection_queue SET state='cancelled',updated_at=now(),result_code='ADMIN_CANCELLED' WHERE id=$1 AND state='queued' RETURNING id",
        [id],c,
      );
      if (!changed) throw new ConflictException('FOOD_QUEUE_NOT_CANCELLABLE');
      await this.event(c,id,'cancelled','ADMIN_CANCELLED',actor);
      return { id };
    });
  }

  private async tick() {
    await this.schedule();
    if (Date.now() >= this.nextScan) {
      await this.rechecks.scan();
      this.nextScan = Date.now()+60*60*1000;
    }
    const claimed = await this.claim(false,true);
    await Promise.all(claimed.map((job) => this.execute(job)));
  }

  private async schedule() {
    await this.db.tx(async (c) => {
      const due = await this.db.query<FoodCampaign & { actor: string; scheduledFor: Date }>(
        `SELECT ${campaigns.replace(/\bid\b/,'s.id')},s.updated_by AS actor,s.next_run_at AS "scheduledFor"
        FROM studio_collection_campaigns s WHERE s.enabled AND s.next_run_at<=now() AND EXISTS
        (SELECT 1 FROM users u WHERE u.id=s.updated_by AND u.role='ADMIN' AND u.status='ACTIVE')
        ORDER BY s.next_run_at LIMIT 8 FOR UPDATE OF s SKIP LOCKED`,[],c,
      );
      for (const campaign of due) {
        await this.queueCampaign(c,campaign,'refresh',campaign.actor,'schedule:'+campaign.scheduledFor.toISOString(),true);
        await this.db.query('UPDATE studio_collection_campaigns SET next_run_at=now()+make_interval(mins=>interval_minutes) WHERE id=$1 AND enabled',[campaign.id],c);
      }
    });
  }

  private async queueCampaign(c: PoolClient, campaign: FoodCampaign, kind: 'collect'|'refresh', actor: string, key: string, scheduled: boolean) {
    if (!this.areas.some((area) => searchKey(area) === searchKey(campaign.area))) {
      if (scheduled) {
        await this.db.query('UPDATE studio_collection_campaigns SET enabled=false,next_run_at=NULL WHERE id=$1',[campaign.id],c);
        return 0;
      }
      throw new ConflictException('FOOD_CAMPAIGN_AREA_NOT_APPROVED');
    }
    let added = 0;
    for (const target of campaign.targets) {
      if ((scheduled || kind==='refresh') && (target.platform==='facebook'||target.platform==='tiktok')) continue;
      const ref = identifyUrl(target.url,target.platform==='rss')!;
      const targetKey = identity(ref);
      if (await this.insert(c,campaign.id,kind,targetKey,digest([campaign.id,key,kind,targetKey].join(':')),
        { target, label:ref.canonicalUrl ?? target.url, area:campaign.area, keywordIds:campaign.keywordIds }, actor,scheduled)) added++;
    }
    if (added) await this.db.query('UPDATE studio_collection_campaigns SET last_queued_at=now() WHERE id=$1',[campaign.id],c);
    return added;
  }

  private async insert(c: PoolClient,campaignId: string | null, kind: StudioQueueKind,target: string,key: string,
    payload: object,actor: string,scheduled: boolean,sourceId?: string,
  ) {
    const row = await this.db.one<{ id: string }>(
      `INSERT INTO studio_collection_queue(campaign_id,kind,target_key,job_key,payload,actor_id,scheduled,source_id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING id`,
      [campaignId,kind,target,key,payload,actor,scheduled,sourceId ?? null],c,
    );
    if (row) await this.event(c,row.id,'queued',null);
    return !!row;
  }

  private async lockCampaign(id: string, revision: number | undefined, c: PoolClient) {
    const current = await this.db.one<FoodCampaign>(`SELECT ${campaigns} FROM studio_collection_campaigns WHERE id=$1 FOR UPDATE`,[id],c);
    if (!current) throw new NotFoundException('FOOD_CAMPAIGN_NOT_FOUND');
    if (revision !== undefined && current.revision !== revision) throw new ConflictException('FOOD_CAMPAIGN_CHANGED');
    return current;
  }

  private async cancelCampaignJobs(id: string, scheduledOnly: boolean, c: PoolClient) {
    await this.db.query('SELECT pg_advisory_xact_lock(38907,1)',[],c);
    if (await this.db.one(
      "SELECT 1 FROM studio_collection_queue WHERE campaign_id=$1 AND state='running' AND (NOT $2 OR scheduled)",[id,scheduledOnly],c,
    )) throw new ConflictException('FOOD_CAMPAIGN_BUSY');
    const cancelled = await this.db.query<{ id: string }>(
      `UPDATE studio_collection_queue SET state='cancelled',updated_at=now(),result_code='CAMPAIGN_CHANGED'
      WHERE campaign_id=$1 AND state='queued' AND (NOT $2 OR scheduled) RETURNING id`,[id,scheduledOnly],c,
    );
    for (const row of cancelled) await this.event(c,row.id,'cancelled','CAMPAIGN_CHANGED');
  }

  private async usage(c?: PoolClient) {
    return (await this.db.one<{ ai: number; web: number; webMinute: number }>(
      `WITH clock AS (
         SELECT date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS day_start
       )
       SELECT count(*) FILTER(WHERE q.kind='extract' AND a.created_at>=day_start)::int AS ai,
       count(*) FILTER(WHERE q.kind<>'extract' AND a.created_at>=day_start)::int AS web,
       count(*) FILTER(WHERE q.kind<>'extract' AND a.created_at>now()-interval '1 minute')::int AS "webMinute"
       FROM studio_collection_activity a JOIN studio_collection_queue q ON q.id=a.queue_id CROSS JOIN clock
       WHERE q.intake_run_id IS NULL AND a.action='attempt' AND a.created_at>=least(day_start,now()-interval '1 minute')`,[],c,
    ))!;
  }

  private async claim(wantsAi: boolean, onlyScheduled: boolean, actor?: string) {
    return this.db.tx(async (c) => {
      await this.db.query('SELECT pg_advisory_xact_lock(38907,1)',[],c);
      const interrupted = await this.db.query<{ id: string; state: string }>(
        `UPDATE studio_collection_queue SET state=CASE WHEN attempts<$1 THEN 'queued' ELSE 'failed' END,
         next_at=now()+interval '1 minute',result_code='INTERRUPTED',updated_at=now()
         WHERE intake_run_id IS NULL AND state='running' AND started_at<now()-interval '5 minutes' RETURNING id,state`,[maxAttempts],c,
      );
      for (const row of interrupted) await this.event(c,row.id,row.state,'INTERRUPTED');
      const used = await this.usage(c);
      const inFlight = (await this.db.one<{ count: number }>("SELECT count(*)::int AS count FROM studio_collection_queue WHERE intake_run_id IS NULL AND state='running'",[],c))!.count;
      const remaining = wantsAi ? this.aiPerDay-used.ai : Math.min(this.webPerDay-used.web,this.webPerMinute-used.webMinute);
      const limit = Math.min(remaining,this.concurrency-inFlight);
      if (limit <= 0) return [];
      const selected = await this.db.query<Queued>(
        `UPDATE studio_collection_queue SET state='running',attempts=attempts+1,started_at=now(),updated_at=now(),result_code=NULL
        WHERE id IN (SELECT q.id FROM studio_collection_queue q
          WHERE q.intake_run_id IS NULL AND q.state='queued' AND q.next_at<=now() AND (q.kind='extract')=$1 AND (NOT $2 OR (q.scheduled AND EXISTS
          (SELECT 1 FROM studio_collection_campaigns s WHERE s.id=q.campaign_id AND s.enabled)))
          AND (q.kind<>'extract' OR q.actor_id=$4) AND EXISTS
          (SELECT 1 FROM users u WHERE u.id=q.actor_id AND u.role='ADMIN' AND u.status='ACTIVE')
          ORDER BY q.next_at,q.created_at,q.id LIMIT $3 FOR UPDATE OF q SKIP LOCKED)
        RETURNING ${queue},actor_id AS "actorId",payload`,[wantsAi,onlyScheduled,limit,actor ?? null],c,
      );
      for (const row of selected) await this.event(c,row.id,'attempt',null);
      return selected;
    });
  }

  private async execute(job: Queued) {
    let result: Outcome;
    try {
      result = job.kind === 'extract' ? await this.extract(job) : await this.collect(job);
    } catch (error) {
      if (error instanceof FetchPolicyError) {
        result = { state: error.retryable ? 'failed' : 'blocked', code:error.code, retry:error.retryable };
      } else {
        const message = error instanceof HttpException ? error.message : '';
        const code = /^[A-Z0-9_]{3,70}$/.test(message) ? message : 'FOOD_QUEUE_FAILED';
        const retry = ['COLLECTOR_BUSY','AI_BUSY','RETRY_LATER','DATABASE_UNAVAILABLE','FOOD_QUEUE_FAILED'].includes(code);
        result = { state:retry ? 'failed' : 'blocked',code,retry };
      }
    }
    await this.db.tx(async (c) => {
      const retrying = result.retry && job.attempts<maxAttempts;
      const state = retrying ? 'queued' : result.state;
      const changed = await this.db.one(
        `UPDATE studio_collection_queue SET state=$3,result_code=$4,updated_at=now(),
        next_at=CASE WHEN $3='queued' THEN now()+make_interval(secs=>$5) ELSE next_at END,
        collector_job_id=coalesce($6,collector_job_id),source_id=coalesce($7,source_id),extraction_job_id=coalesce($8,extraction_job_id)
        WHERE id=$1 AND attempts=$2 AND state='running' RETURNING id`,
        [job.id,job.attempts,state,result.code,60*2**(job.attempts-1),result.collectorId,result.sourceId,result.extractionId],c,
      );
      if (changed) await this.event(c,job.id,state,result.code);
    });
  }

  private async collect(job: Queued): Promise<Outcome> {
    const target = job.payload.target!;
    if (!job.payload.area || !this.areas.some((area) => searchKey(area) === searchKey(job.payload.area!))) {
      throw new ForbiddenException('FOOD_CAMPAIGN_AREA_NOT_APPROVED');
    }
    const web = target.platform==='website'||target.platform==='rss';
    if (job.kind==='refresh' && !web) return { state:'blocked',code:'MANUAL_SOURCE_REQUIRED' };
    if (web && (target.rights.reference!=='allowed' || !storageAllowed(target.rights))) throw new ForbiddenException('STORAGE_PERMISSION_REQUIRED');
    const batch = { urls:target.url,rss:target.platform==='rss',automatic:web,rights:target.rights,keywordIds:job.payload.keywordIds };
    const preview = await this.collector.preview(batch);
    let linked = (await this.collector.confirm({ ...batch,token:preview.token }))[0];
    if (!linked) return { state:'blocked',code:'FOOD_CAMPAIGN_TARGET_INVALID' };
    const collectorId = linked.id;
    if (!web) return { state:linked.sourceId ? 'completed' : 'blocked',code:linked.sourceId ? 'MANUAL_SOURCE_LINKED' : 'MANUAL_SOURCE_REQUIRED',collectorId,sourceId:linked.sourceId };
    if (job.kind==='refresh' && linked.sourceId && (target.platform==='website'||target.platform==='rss')) {
      const checked = await this.collector.refreshAuthorized(linked.sourceId,target.url,target.platform);
      if (checked.changed) await this.rechecks.sourceChanged(linked.sourceId,checked.hash);
      return { state:'completed',code:checked.changed ? 'SOURCE_CHANGED' : 'SOURCE_UNCHANGED',collectorId,sourceId:linked.sourceId };
    }
    if (linked.canRun || linked.canRetry) linked = await this.collector.run(linked.id);
    if (linked.status==='collected' || linked.status==='partial') {
      return { state:'completed',code:linked.status==='collected' ? 'COLLECTED' : 'COLLECTED_PARTIAL',collectorId,sourceId:linked.sourceId };
    }
    const retry = linked.canRetry || linked.status==='collecting';
    return { state:retry || linked.status==='failed' ? 'failed' : 'blocked',code:linked.errorCode ?? linked.status.toUpperCase(),
      retry,collectorId,sourceId:linked.sourceId };
  }

  private async extract(job: Queued): Promise<Outcome> {
    if (!job.sourceId) throw new BadRequestException('FOOD_SOURCE_UNAVAILABLE');
    const latest = await this.collector.source(job.sourceId);
    if (!latest.aiReady || latest.rights.reference !== 'allowed') throw new ForbiddenException('AI_NOT_ALLOWED');
    let result = await this.ai.start(job.sourceId,job.actorId,job.payload.area);
    if (job.attempts>1 && result.status==='failed' && result.retryable) result = await this.ai.retry(result.id,job.actorId);
    const retry = result.retryable || result.status==='processing';
    const state = result.status==='completed'||result.status==='insufficient' ? 'completed' : result.status==='permission_required' ? 'blocked' : 'failed';
    return { state,code:result.errorCode ?? result.status.toUpperCase(),retry,extractionId:result.id,sourceId:job.sourceId };
  }

  private event(c: PoolClient, id: string, action: string, code: string | null, actor?: string) {
    return this.db.query('INSERT INTO studio_collection_activity(queue_id,action,code,actor_id) VALUES($1,$2,$3,$4)',[id,action,code,actor ?? null],c);
  }
}

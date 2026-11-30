"""Xuất mô hình sang ml/artifacts để inference-service sử dụng."""
import argparse


def main() -> None:
    parser = argparse.ArgumentParser(description="Xuất mô hình sang ml/artifacts để inference-service sử dụng")
    parser.add_argument("--config", required=True, help="đường dẫn file trong configs/")
    args = parser.parse_args()
    raise NotImplementedError(f"TODO: export_model ({args.config})")


if __name__ == "__main__":
    main()

"""Đánh giá chất lượng trên tập test."""
import argparse


def main() -> None:
    parser = argparse.ArgumentParser(description="Đánh giá chất lượng trên tập test")
    parser.add_argument("--config", required=True, help="đường dẫn file trong configs/")
    args = parser.parse_args()
    raise NotImplementedError(f"TODO: evaluate ({args.config})")


if __name__ == "__main__":
    main()

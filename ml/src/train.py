"""Huấn luyện mô hình theo file cấu hình trong configs/."""
import argparse


def main() -> None:
    parser = argparse.ArgumentParser(description="Huấn luyện mô hình theo file cấu hình trong configs/")
    parser.add_argument("--config", required=True, help="đường dẫn file trong configs/")
    args = parser.parse_args()
    raise NotImplementedError(f"TODO: train ({args.config})")


if __name__ == "__main__":
    main()

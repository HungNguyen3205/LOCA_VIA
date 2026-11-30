"""Làm sạch, chia dữ liệu train/validation/test."""
import argparse


def main() -> None:
    parser = argparse.ArgumentParser(description="Làm sạch, chia dữ liệu train/validation/test")
    parser.add_argument("--config", required=True, help="đường dẫn file trong configs/")
    args = parser.parse_args()
    raise NotImplementedError(f"TODO: prepare_data ({args.config})")


if __name__ == "__main__":
    main()

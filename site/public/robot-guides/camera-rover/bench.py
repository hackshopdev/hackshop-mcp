"""Optional short BLE bench check. Inspect the route before arming. No camera or cloud access."""

import argparse


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--name", required=True, help="Exact advertised Create 3 name")
    parser.add_argument("--arm", action="store_true", help="Enable one 20 cm move")
    args = parser.parse_args()
    if not args.arm or not args.name.strip():
        parser.error(
            "Motion disabled. Supply a specific name and --arm after bench checks."
        )
    from irobot_edu_sdk.backend.bluetooth import Bluetooth
    from irobot_edu_sdk.robots import Create3, event

    robot = Create3(Bluetooth(args.name.strip()))

    @event(robot.when_play)
    async def trial(robot):
        try:
            await robot.move(20)
        finally:
            await robot.stop()

    robot.play()


if __name__ == "__main__":
    main()

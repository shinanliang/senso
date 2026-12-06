# Senso

Senso is a concept for a sensory recovery mask and companion app. This interactive prototype explores how people can adjust their environment, take a short break, and control the mask through both an app interface and physical buttons.

## Explore the prototype

- **Companion app:** [Open Senso](https://shinanliang.github.io/senso/)
- **In-mask experience:** [Open the mask interface](https://shinanliang.github.io/senso/in-mask/)

## What you can try

- Explore the mask in the 3D preview.
- Adjust light, sound, and temperature settings.
- Switch between display modes.
- Create and use personal modes.
- Preview the in-mask interface and its physical controls.
- Review sample break history.

## Physical controls

The in-mask interface includes a Web Serial connection option for a compatible RedBoard running the matching Arduino sketch. The sketch is included at `in-mask/still_mask_controls.ino`.

To test with hardware, upload the sketch to the board, connect it to your computer, and use a browser that supports Web Serial. Close the Arduino Serial Monitor before connecting through the webpage.

The interface can also be explored without hardware. Some app data and device feedback are simulated for prototype testing.

## Project status

Senso is a design prototype created for interaction and usability testing. It is not a finished medical or consumer device.

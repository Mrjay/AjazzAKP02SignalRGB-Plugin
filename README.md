# AjazzAKP02SignalRGB-Plugin
# Ajazz AKP02 plugin for SignalRGB

A community plugin that aims to drive the Ajazz AKP02 secondary display (1920x462, USB `0300:3017`) from SignalRGB on Linux.

This project is unofficial. It is not affiliated with or endorsed by Ajazz or SignalRGB.

| Feature | State |
| Device detection                                                         | Working |\
| Listed as an LCD, with LCD controls                                      | Working |\
| LCD widgets shown on the panel                                           | Working |\
| Panel Power and Panel Backlight settings                                 | Working in seperate control panel |\
| LCD section's off switch and brightness                                  | Not controlled through lighting, signalrgb currently expecting RGB light strip? |\

## Requirements

- SignalRGB for Linux (beta)
- An Ajazz AKP02 connected by USB
- Read and write access to the device's HID node

## Installation

1. Close any other program that drives the panel, such as `akp02d`.
2. Copy `Ajazz_AKP02.js` into your SignalRGB user plugins folder.
3. Remove any other plugin that claims `0300:3017`.
4. Restart SignalRGB.
5. Select the AKP02 and choose your widgets in its LCD section.

The panel takes portrait images. For landscape use, set the LCD rotation to 90° or 270° through SignalRGB.

## Settings

| Setting | Effect |
| Panel Power               | Turns the panel on or off |
| Panel Backlight           | Sets the backlight from 0 to 100 (default 80) |

## Troubleshooting

Open the device console. After the first frame you should see a line like this:

```
First frame: <size> bytes, 462x1920, baseline
```

- **No line, or an error in `Render()`:** `LCD.getFrame()` is not returning a frame. Please open an issue with the console output.
- **Line appears but the screen does not change:** set `HEADER_BYTE_12` in the script to `0xB1` and restart SignalRGB.
- **Startup screen is sideways:** this is stored on the device, separately from the frames. Add `crtCommand("SET", [0x00, 0x00]);` to `Initialize()`, run once, then remove it. Not entirely necessary as actual display is controlled through SignalRGB

## How it works

SignalRGB renders the LCD layout and returns it as a JPEG. The plugin sends it to the panel over USB HID:

1. Each report is a `0x00` report ID followed by 1024 bytes, zero padded.
2. Commands are `CRT`, two zero bytes, the command name, two zero bytes, then any parameters.
3. A frame is a 32-byte `CRT..DRA` header followed by the JPEG, split across reports.
4. `STP` displays the frame.

| Command | Purpose |
| --- | --- |
| `DIS` | Screen on |
| `HAN` | Screen off |
| `LIG` | Backlight level |
| `CONNECT` | Keepalive, sent every 5 seconds |
| `STP` | Display the frame |
| `SET` | Startup screen orientation |

Frames are limited to about 10 per second (`FRAME_INTERVAL_MS`).

## Contributing

Reports from AKP02 owners are welcome. Please include your Linux distribution, SignalRGB version and the device console output.

## Credits

Protocol details come largely from [deonspengler/akp02](https://github.com/deonspengler/akp02), a reverse-engineered Linux library for this panel.

AI used to help translate from python to javascript

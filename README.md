# Buninu Linux
- Buninu Linux is a Linux distribution running Bun as PID 1 with the Buninu userspace.
- The entire userland is based on Bun
- It boots an unsigned UEFI UKI (Unified Kernel Image), a single `.EFI` file inside vda.img with these components
  * a prebuilt kernel from Alpine
  * a prebuilt systemd EFI stub from Alpine
  * initramfs JavaScript components:
  * `/init.js`, Buninu userspace, and other modules
  * initramfs Native components:
  * Official `bun-linux-x64-musl` (or `bun-linux-aarch64-musl`) and its dependencies
    + ld-musl-x86_64.so.1 (ld-musl-aarch64.so.1)
    + libc.musl-x86_64.so.1 (libc.musl-aarch64.so.1; intentional copy)
    + libgcc_s.so.1
    + libstdc++.so.6
- Boots on real x86-64 UEFI hardware; QEMU system testing supports both x86_64
  and aarch64 guests.
- The kernel runs `bun` as PID 1
  * Everything an init would normally do — mounting filesystems, loading modules, configuring the network, reaping children
  * happens in JavaScript through `bun:ffi`
  * There is no BusyBox and no C bootstrap.

- Homepage: <https://buninu.org>
- Source: [github.com/jjtseng93/buninu-linux](https://github.com/jjtseng93/buninu-linux)
- Buninu userspace source: [github.com/jjtseng93/buninu](https://github.com/jjtseng93/buninu)
  + **BUNinu Is Not Unix** 🐮
  + **幫你牛** 🐂 ・ **Bunに入魂** 🔥
- <img src="https://raw.githubusercontent.com/jjtseng93/buninu/main/icon.png" width="256">

---

- [繁體中文](README.zh.md)
- [Table of contents](#contents)
- Terminal documentation: `bun x buninu-linux --readme` (English),
  `bun x buninu-linux --readme-zh` or `--docs` (Traditional Chinese).
- .
- Still in the early stages
- [Video here](https://www.reddit.com/r/bun/comments/1wkpraj/buninu_linux_a_distro_with_bun_as_pid_1): Booted successfully on real x86-64 UEFI hardware with `--real`:
  * Bun reaches its interactive REPL
  * `start` starts the Buninu userspace shell
  * `cfg.disk` + shell `mount` mounts local disks
  * `cfg.net` loads common wired NIC and Android USB-tethering drivers and automatically attempts DHCP configuration
  * `cfg.sound` loads every packaged ALSA sound module
  * Android phone USB tethering over RNDIS has been tested successfully, allowing Buninu Linux to access the Internet through an Android phone
  * After a DHCP lease expires or when you need fresh network settings, run `dhclient usb0` (using your interface name). Manual configuration with `ip` remains available.
  * The bundled `jmi` editor, jsmdcui App runtime, and local JavaScript execution also work.
  * Multi-tasking with kernel VT or jsmdcui
    + See [Multitasking modes](#multitasking-modes)
  * The graphical terminal `bunterm` draws on the framebuffer with CJK, colour emoji and kitty images; see [Showing images](#showing-images)
    + Also has mouse click, wheel, and cursor drawing
    + Simplified browser works: buninu-browser natively or casty in chroot debian
    + Playing YouTube with sound (experimental); see [Playing YouTube with sound](#playing-youtube-with-sound-experimental)
    + See [Buninu Browser](#buninu-browser-early-stage-experimental) for the built-in browser, or [Debian and Chromium with casty](#debian-and-chromium-with-casty) for the optional chroot setup
  * [Bootstrap a C compiler from Bun](initramfs/usr/lib/bootstrap/README.md):
    + numbered scripts generate musl headers/CRT, 
    + build TinyCC and download the sources needed to continue through GCC 4.7, starting with `bun /usr/lib/bootstrap/1.prepare-rootfs.js`.

---

- The hello-world EFI application in [Section 1](#1-hello-world) is the starting point that the UKI replaces
- It still builds, and it is the quickest way to check whether the disk image and firmware path work at all.

## Quick start

> [!IMPORTANT]
> This section builds an image for real x86-64 UEFI hardware. To build and
> test either an x86_64 or aarch64 guest with `qemu-system` instead, see
> [Build and test with QEMU on macOS or Linux](#build-and-test-with-qemu-on-macos-or-linux).

You can build the image on an Android phone, but the `--real` image below
boots an x86-64 UEFI computer. It does not install Buninu Linux onto the phone.

- This guide builds a bootable `buninu-linux-<version>.img`
- Fetch and build use JS tools by default and need host Bun, not the native
  build toolchain or Docker. There is no need to enter PRoot just to build.

### Steps

- Install bun first:
  * Android: run these commands in Termux:

    ```sh
    pkg update && pkg upgrade
    pkg i npm
    npm i -g bun
    ```

  * Others: Follow the official guide: <https://bun.com>
- With Bun installed and on `PATH`, choose either build method below.
  * Check by `bun --version`
- Leave `BUNINU_JS_TOOLS` unset (or set it to `1`); `0`, `off` or `false`
  selects the [old shell build](#old-build-shell-tools) instead.

#### Build directly with bun x

Enter a directory where you want to keep the finished image, then run the
published package directly. No `apt install`/`apk add` build tools are needed:

```sh
mkdir -p buninu-build
cd buninu-build
bun x buninu-linux --version
bun x buninu-linux -fb --real --export
```

`--export` copies the completed `vda.img` out of bunx's package directory and
into the directory where the command was invoked, as
`buninu-linux-<version>.img`. Use the exact exported filename printed by the
command when writing the USB drive.

#### Or build from a source checkout

With Git and Bun available:

```sh
git clone https://github.com/jjtseng93/buninu-linux.git buninu-linux
cd buninu-linux
bun ./index.js -fb --real --export
```

This fetches the pinned Alpine/Bun/npm inputs, selects the physical-hardware
modules, builds `vda.img`, and exports `buninu-linux-<version>.img`.

For a smaller image, add `--no-gpu` to either build command:

```sh
bun x buninu-linux -fb --real --no-gpu --export
# From a source checkout:
bun ./index.js -fb --real --no-gpu --export
```

The reference x86-64 `--real` builds produce a **128 MiB** image with
`--no-gpu`, versus **320 MiB** with the default GPU modules and firmware.
This omits the optional GPU bundle while retaining the framebuffer/bunterm
software display path. Image size is calculated from the packaged contents
and may change with later versions.

#### Write the image to a USB drive

The recommended method is **Ventoy**: install it on the USB drive once using
a Windows or Linux computer, then copy image files onto it from Android,
Linux, macOS or Windows. For later builds, simply copy the new `.img` file
onto the same drive; there is no need to flash or reformat it each time.
You can keep multiple images and choose one from Ventoy's boot menu.

On Android, first make the exported image accessible to your file manager.
Run `termux-setup-storage` and accept the storage permission prompt, or allow
Termux to manage all files in Android's app settings if that option is
available. From the directory containing the exported image, copy it to
Download:

```sh
termux-setup-storage
cp buninu-linux-*.img /sdcard/Download/
```

Use the complete exported `.img` (or `vda.img` when not using `--export`),
not the FAT partition inside it. Replace the example filename below with the
exact name printed by the build.

**Android / Termux: copy to a prepared Ventoy drive.** Ordinary non-root
Android/Termux cannot directly access a USB block device with `dd`; PRoot
does not grant that access either. One option is to install
[Ventoy on the USB drive using a Windows or Linux computer](https://www.ventoy.net/en/doc_start.html)
first, then connect it to Android via USB OTG and use a file manager to copy
the `.img` onto Ventoy's data partition. Safely eject it, boot the target PC from the USB
drive, and select the image in Ventoy's menu. Ventoy supports `.img` files;
no extraction or renaming to `.iso` is needed.

---

Installing Ventoy initially erases the selected USB drive. Later copying an
image file onto it does not require reformatting. Do not use `dd` or Rufus
on that drive if you want to preserve its Ventoy installation.

Choose either Ventoy or direct image writing, not both. If you used Ventoy,
skip the Linux/macOS/Windows direct-write methods below and continue to
[Booting from the USB drive](#booting-from-the-usb-drive).

**Linux: write directly with `dd`.** Identify the USB drive with `lsblk` and
unmount its mounted partitions first. `/dev/sdX` below means the whole disk,
not a partition such as `/dev/sdX1`. This overwrites the destination disk,
including its partition table and existing files; check the device carefully.

```sh
sudo dd if='buninu-linux-<version>.img' of=/dev/sdX bs=4M conv=fsync status=progress
```

**macOS: write directly with `dd`.** Use `diskutil list` to identify the USB
drive, then substitute its actual disk number for `N` below. The same
whole-disk overwrite warning applies. Use macOS's `bs=4m` spelling; press
`Ctrl-T` during the copy to request progress.

```sh
diskutil list
diskutil unmountDisk /dev/diskN
sudo dd if='buninu-linux-<version>.img' of=/dev/rdiskN bs=4m
sync
diskutil eject /dev/diskN
```

**Windows: write with [Rufus](https://rufus.ie/).** Rufus supports raw `.img`
disk images, not just ISO files (see its [official FAQ](https://github.com/pbatard/rufus/wiki/FAQ#openbsd)).
Select the correct USB device, select the exported `.img` as the boot image,
and start writing. Use DD/raw-image mode if prompted. This overwrites the
selected USB drive; no conversion to `.iso` is needed.

#### Booting from the USB drive

Boot that drive as x86-64 UEFI media. The UKI is unsigned, so disable Secure
Boot unless you sign it yourself. A successful physical boot reaches the local
display and USB keyboard with a welcome ending like this:

```text
Welcome to Buninu Linux!
Bun 1.4.5 is now PID 1
Type start() to run buninu --local
Configuration getters: cfg.all, cfg.disk, cfg.net, cfg.power, cfg.sound, cfg.gpu

bun-repl>
```

If this welcome is not visible, later kernel messages may simply have scrolled
over it on the same console. Press Enter at an empty REPL prompt; an empty or
whitespace-only line prints the welcome and current `cfg.*` getter list again.

Load only the subsystem needed, then enter the Buninu shell:

```js
cfg.net       // wired NIC and Android USB-tethering drivers
cfg.disk      // SATA/NVMe/USB storage drivers and detected block devices
cfg.power     // battery, AC, button and thermal drivers
cfg.sound     // all packaged ALSA sound modules and detected sound devices
start()
```

Once `start()` opens the Buninu shell, run:

```sh
bunterm 2
```

This opens the graphical terminal on virtual console 2 and switches to it.
It supports Chinese text, emoji and the browser's terminal graphics. Use
`Ctrl+Alt+F1` to return to the original console and `Ctrl+Alt+F2` to return
to this terminal.

Run `poweroff` for a synced
shutdown. After editing the initramfs, `bun ./index.js -b --real --export` rebuilds the
image; `-h` lists all flags.

### Build and test with QEMU on macOS or Linux

> [!IMPORTANT]
> This section covers guests built and run with `qemu-system` only. To build
> an image for real x86-64 UEFI hardware, follow [Quick start](#quick-start)
> above and use `-fb --real --export`.

The commands in this section assume you have cloned the source and changed
into its directory, as in [Or build from a source checkout](#or-build-from-a-source-checkout).
You do not need to run that section's `--real` build first. Bun must be on
`PATH`; install QEMU as shown below.

The same `index.js` builds and boots Buninu Linux in QEMU on a Mac or Linux
host. `--arch` picks the guest:

| host | `--arch x86_64` (default) | `--arch aarch64` (alias `arm64`) |
| --- | --- | --- |
| Apple Silicon Mac | q35, emulated (TCG) | `virt`, hardware-accelerated (Hypervisor.framework) |
| Intel Mac | q35, hardware-accelerated (Hypervisor.framework) | `virt`, emulated (TCG) |
| x86-64 Linux | q35, hardware-accelerated (KVM) when `/dev/kvm` is usable | `virt`, emulated (TCG) |
| arm64 Linux | q35, emulated (TCG) | `virt`, hardware-accelerated (KVM) when `/dev/kvm` is usable |
| Android Termux | q35, emulated (TCG) | `virt`, KVM when `/dev/kvm` is usable, otherwise TCG |

`run-qemu.sh` chooses the accelerator itself; `ACCEL=tcg` forces emulation.

#### macOS

The default JS tools build directly on macOS with host Bun, without Docker.
If you opt out with `BUNINU_JS_TOOLS=0`, `index.js` runs the shell fetch and
build stages in a Debian-based `oven/bun:1.4.5` container built from
[`Dockerfile`](Dockerfile), with the checkout bind-mounted. The image is built
on first use and tagged with a hash of the Dockerfile. Only the run stage uses
the Mac itself in that shell-tools mode:

```sh
# Host Bun for -f/-b; QEMU and its UEFI firmware for -r
brew install qemu

# Apple Silicon: Hypervisor.framework accelerates the aarch64 guest
bun ./index.js -fbr --arch arm64

# The x86_64 guest works too, emulated
bun ./index.js -fbr
```

The first boot line from `run-qemu.sh` names the guest, machine, accelerator
and firmware it picked. A bare `-r` boots whichever architecture `vda.img`
was last built for; `-br --arch arm64` is the aarch64 edit-and-boot loop.
To run `bunterm` in a QEMU window on the aarch64 guest, see
[What differs on aarch64](#what-differs-on-aarch64).

#### amd64 Linux

On Debian or Ubuntu, the default JS build needs host Bun, not the native
build toolchain. QEMU uses KVM for the x86_64 guest when the user can open
`/dev/kvm`. Install QEMU and its firmware, then build and boot:

```sh
sudo apt install qemu-system-x86 ovmf
bun ./index.js -fbr
```

To run an aarch64 guest, additionally install `qemu-system-arm` and
`qemu-efi-aarch64`. Cross-binutils are not needed for the default JS build.
For the optional [old shell build](#old-build-shell-tools), install its native
toolchain (including `binutils-aarch64-linux-gnu` for aarch64), or set
`BUNINU_JS_TOOLS=0` and pass `--docker` to use the build container instead.

#### What differs on aarch64

* The image is `vda/EFI/BOOT/BOOTAA64.EFI` on the same GPT disk, built from
  Alpine's aarch64 packages and `bun-linux-aarch64-musl`.
* The serial console is `ttyAMA0` (QEMU `virt`'s PL011) instead of `ttyS0`.
* `--real` is x86_64 only: its module set is PC hardware.
* QEMU's `virt` machine has no display or PS/2 devices, so by default
  `bunterm` has nothing to draw on; the serial REPL and the Buninu shell work
  as on x86_64. To run `bunterm`, build with `--linux-lts` and give QEMU a
  `ramfb` display and virtio input devices. On a Mac, `-display cocoa` opens
  the window:

  ```sh
  bun ./index.js -fbr --arch arm64 --linux-lts -- \
      -device ramfb -device virtio-keyboard-pci -device virtio-mouse-pci -display cocoa
  ```

  Once that image is built, boot it again without rebuilding (and without
  Docker). `--linux-lts` belongs to the build, so leave it off `-r`:

  ```sh
  bun ./index.js -r --arch arm64 -- \
      -device ramfb -device virtio-keyboard-pci -device virtio-mouse-pci -display cocoa
  ```

  `start()` in the serial REPL, then `bunterm 2` opens bunterm on VT 2 in the
  QEMU window and returns to the serial shell; type into the window. The
  bare `bunterm` also defaults to VT 2, leaving VT 1 available for hardware
  setup. Using a VT other than the active one starts it detached (see [Multiple virtual consoles with bunterm](#multiple-virtual-consoles-with-bunterm)). The
  firmware sets up ramfb at 800×600, and `init.js` loads `simpledrm` so it
  becomes `/dev/fb0` (see [graphics.md](graphics.md#trying-it)).
* `--export` writes `buninu-linux-<version>-aarch64.img`.
* Before the kernel starts, Homebrew's aarch64 EDK2 prints a few
  `Error: Image at … start failed` lines (its own drivers for hardware `virt`
  does not have) and `ConvertPages: failed to find range …` (it cannot place
  the UKI at the stub's preferred address and relocates it). Both are
  harmless; `BdsDxe: starting Boot0001` follows and the boot continues.

#### Testing on a Linux host in Docker

`test/host/host-test.sh` checks the Linux-host path from any machine with
Docker: it starts a fresh `oven/bun:1.4.5` container of the chosen CPU with the
build packages above and QEMU, clones the committed `HEAD` of this checkout,
builds both guests with Bun and the default JS tools (not nested `--docker`) and boots each one,
driving the serial console through `test/host/boot-test.exp`:

```sh
test/host/host-test.sh arm64     # a Linux arm64 host (native on Apple Silicon)
test/host/host-test.sh amd64     # a Linux x86-64 host (emulated there)
```

Every step — REPL, `start()`, `uname`, eth0, PID 1, a tmpfs mount, a fetch
from the guest, `poweroff` — waits for its expected output, and the run ends
with `### PASS` and exit status 0 or `### FAIL` and 1. Uncommitted changes to
the project are not tested; commit first. `GUESTS=aarch64` limits the guests,
`BUILD_FLAGS=--linux-lts` adds build flags, and `downloads/` is used read-only
as the download cache. Docker Desktop exposes no `/dev/kvm`, so there both
guests run under TCG; on a Linux host with KVM the script passes it through
and the matching guest boots with `accel=kvm`. On macOS the same
`boot-test.exp` also drives a local boot: `expect test/host/boot-test.exp
"$PWD" aarch64` after `bun ./index.js -b --arch arm64`.

`ALPINE_MIRROR` swaps the Alpine CDN for a mirror, e.g.
`ALPINE_MIRROR=https://mirrors.edge.kernel.org/alpine`; every download is still
checked against its pinned SHA-256.

## Using Buninu Linux

### Basic configuration

Real hardware is the primary target. Boot the USB drive with Secure Boot
disabled unless you have signed the UKI yourself. The physical display and USB
keyboard provide the `bun-repl>` prompt.

Load only the hardware subsystem you need:

```js
cfg.net
cfg.disk
cfg.power
cfg.sound
```

`cfg.net` loads the packaged wired-network and Android USB-tethering drivers,
prints detected interfaces and MAC addresses, and automatically attempts DHCP
configuration. If it succeeds, no additional DHCP command is needed.

After a lease expires or when you need to obtain network settings again,
enter the Buninu shell with `start()` and run `dhclient usb0` (replace `usb0`
with your interface name). It configures the interface once and exits;
there is no automatic renewal.

For a manually configured static address, use:

```sh
ip link set eth0 up
ip addr add 192.168.1.50/24 dev eth0
ip route add default via 192.168.1.1
```

The real image initializes `/etc/resolv.conf` with `1.1.1.1` and `8.8.8.8`;
replace them if your network requires different DNS servers. `cfg.disk` loads
common SATA/PATA/SCSI, NVMe/VMD and USB-storage drivers so detected disks and
partitions appear in `/dev`. `cfg.sound` unconditionally loads every sound
module packaged in the image, then lists the resulting `/dev/snd` devices; it
does not probe the hardware before loading modules. To inspect a filesystem
without mounting it:

```sh
mount -fv /dev/sda1 /mnt
```

Run `poweroff` for a synced shutdown.

### Using bunterm

`bunterm` is the graphical terminal on the Linux framebuffer. It displays CJK
text, colour emoji and Kitty graphics without starting X11 or Wayland. On the
real-hardware image, enter the shell with `start()` at the `bun-repl>` prompt,
then run:

```sh
bunterm                     # open a new VT after the last session; first is tty2
bunterm 3 -s 16             # another session, with a 16 px font (default: 13)
# Alternatively, start a specific application on an unused VT:
bunterm 4 -e jsmdcui --allow-url README.md
```

To open a web URL or an existing local file in a new browser terminal:

```sh
xdg-open https://buninu.org
xdg-open "./page with spaces.html"
```

`xdg-open` runs `bunterm -e buninu-browser URL` on a new VT. HTTP/HTTPS URLs
and `about:` URLs open directly; local paths and `file://` URLs are resolved to existing regular
files and encoded as absolute file URLs. Directories and other URL schemes
are not supported. Run `xdg-open --help` for usage.

Use `Ctrl+Alt+F1` to return to the initial console, `Ctrl+Alt+F2` to return to
VT 2, or `Alt+Left` / `Alt+Right` to switch VTs. From a shell, `chvt 1` and
`chvt 2` do the same. Switching preserves the running sessions; exiting a
session's shell or application ends that bunterm.

Click the screen's top-left **2×2 pixels** to open its menu:

| Control | Usage |
| --- | --- |
| 🔤 Font − / + | Resize the current session's text and terminal grid. The size is centred between the buttons. |
| 📋 Copy | Left-drag to select terminal text, then copy it to the shared xclip clipboard. Selection is available only when the application has not enabled mouse reporting. |
| 📥 Paste | Paste from xclip. Applications that enable bracketed paste receive its delimiters; other applications receive plain text. |
| Command input | Click the light input field or press Tab. Type `font 16`, `font +`, `font -`, `copy`, `paste`, `vt 2` or `help`, then press Enter. These are local bunterm commands. |
| VT list | Switch to an existing bunterm or the initial tty. The active VT is marked `(current)`. |
| + New bunterm | Start bunterm on the tty after the highest listed number, using the current font size. |

Press Esc to close the menu. Font changes last for the current session.
The mouse wheel scrolls terminal history when the application does not request
mouse events. `--no-mouse` disables mouse input and the menu;
`--no-clipboard` disables both menu clipboard actions and OSC 52.
See [Clipboard](#clipboard) for sharing text between applications.

**Kitty keyboard:** applications can negotiate flags **1, 2 and 8**, using the
same encoder as jsgotty, to distinguish Ctrl/Alt/Shift/Super combinations and
request press, repeat and release events. No launch flag is needed. Ordinary
applications retain the console's translated input; the original keyboard mode is restored
when the application disables Kitty or bunterm exits. VT-switching shortcuts stay
reserved. Dead-key/Compose sequences are not yet implemented in Kitty mode.
Use `bunterm --help` for full options and keyboard details.

Casty is the default terminal frontend for [buninu-browser](#buninu-browser-early-stage-experimental) and [buninu-land](#buninu-land-early-stage-experimental): it displays their graphics inside bunterm and forwards keyboard and mouse input. See the linked sections below for usage.

Click the FPS button on the right of the bunterm menu title to toggle a cyan counter at the top-right of the terminal. It reports newly presented Kitty image frames per second (such as Casty/Land output), sampled once per second; mouse/menu redraws are excluded. Static images and text-only sessions show 0 FPS. The setting is local to this bunterm session and defaults off.

To inspect the current picture path in Casty, press `Ctrl-E`, type `kitty`,
and press Enter. In Land, click **@** instead to open the command line.
For example, `Kitty: file · format=bgra` reports shared-file raw frames;
`rgba` is also raw, while PNG/JPEG indicate encoded images. Raw is negotiated
automatically with supported local peers; no extra launch flag is needed.
The bunterm FPS counter measures presented images, not a client's rendering FPS.

### Using Bun Modern Shell

bunmsh is the dependency-free, mksh-inspired shell bundled with Buninu. Its
main features are:

- Lines beginning with `Bun.*` run as JavaScript; returned values are printed
  and promises are awaited automatically. Use `Bun.e;` or `Bun.e,` for
  arbitrary JavaScript.
- Lightweight cwd tabs keep several working directories ready. In bunmsh,
  `Ctrl-T` creates or cycles right through tabs, while `Alt-T` cycles left.
  * Also useful cmds: `tab n`, `tab c`(Alt-C)
- Shell variables and JavaScript share a live variable table by `$.`, and `Bun.sha`
  can retain JavaScript values across commands and cwd tabs.
- Saved history, Bash/Fish history import, completions, and ghost suggestions
  are available interactively.
- `serve [directory]` starts a browsable HTTP file server. Together with
  Android USB tethering, it provides a simple way to transfer files between
  Buninu Linux and the connected phone.
- Cross-platform builtins and PATH-fallback commands.
- `Ctrl-U` removes and saves the text before the cursor; press it again at the
  beginning of the line to restore it. `Ctrl-K` independently toggles the text
  after the cursor when at the end of the line.
- Unquoted pathname patterns use `Bun.Glob` and follow directory symbolic
  links used as intermediate path components, as traditional shells do. This
  matters for sysfs, where class entries are normally links. For example:

```sh
ls /sys/class/net/*/device
```

For a readable process overview, run:

```sh
pspac

# Kernel threads show as [name]; filter them out to see only userspace
pspac | grep -v '\[[a-z]'
```

`pspac` shows the real `PID COMMAND` process table and highlights each command
line as shell syntax with micro's Monokai colours. Leading directories are
dimmed so the program name stands out. Use `pspa` for the same table as plain
text.

See the [bunmsh repository](https://github.com/jjtseng93/bunmsh) for its full
syntax, interactive controls, builtins, and current compatibility details.

### Editor quick start

The bundled `jmi` terminal editor works without a network connection:

```sh
jmi hlw.js
```

- The recommended `jmi` color theme is `cmc-tc`
- Set it by: 
  * Press `Ctrl-E`
  * Type `theme ` (including the trailing space)
  * Press `Tab`, select it with up/dn keys
  * Press `Enter`. 
  
- Enter and save(Ctrl-S) this content:

```js
console.log("Hello world from real hardware");
```

After leaving the editor with `Ctrl-Q`, run it locally:

```sh
bun hlw.js
```

If `Enter` is not recognized in a particular terminal, try `Ctrl-J` or
`Ctrl-M`.

#### jsmdcui
- `jsmdcui` is the same editor, but by default executes markdown files as interactive Apps
- Be careful not to run markdown files from strangers
  * Otherwise it can run any command on your PC
- `jsmdcui --cdp-maze` runs a self-solving maze game
  * Run `bunterm 2` first to show its Emojis

### Multitasking modes

#### Multiple virtual consoles with bunterm

Run a separate `bunterm` on each Linux virtual console. A numeric positional
argument is a short form of the corresponding device, so `bunterm 2` means
`bunterm /dev/tty2`. Omitting the argument opens a new VT after the last known session (tty2 initially):

```sh
bunterm 2
bunterm 3 -s 13
```

When the named VT is not the active one, `bunterm` starts there as a detached
session, switches the display to it, and immediately returns control to the
calling shell. Switch among VTs with `Ctrl+Alt+F1` through `Ctrl+Alt+F12`, or
move to the previous or next VT with `Alt+Left` and `Alt+Right`. Each VT keeps
its own terminal session; an inactive bunterm continues processing its PTY but
stops drawing until its VT becomes active again. Only one bunterm can control a
given VT. If one is already in use, the error identifies its PID and suggests
another VT number.

#### Panes, terminals, and tabs with jsmdcui

`jmi` and jsmdcui can keep editors and terminal sessions open together. Press
`Ctrl-E`, type `term`, and press `Enter` to open the default Buninu shell in a
terminal pane. `term COMMAND` starts a specific command instead. Use `vsplit`,
`hsplit`, or `tab` from the same `Ctrl-E` command prompt to create another
editor pane or tab; each command optionally accepts a filename. From an editor
pane, `Ctrl-T` is the direct shortcut for a new empty tab.

##### Pane and tab controls

| Input | Result |
| --- | --- |
| Click a pane | Focus that editor or terminal pane. |
| `Ctrl-T` in an editor pane | Open a new empty tab. |
| `Ctrl-W` once | Move to the next pane in the current tab, from either an editor or terminal pane. |
| `Alt-T` | Move to the next tab. |
| **`Ctrl-W` twice quickly** | **Important escape hatch:** move to the next tab like `Alt-T`, or create an editor tab when needed. See the detailed explanation below. |
| `Esc` in a terminal pane | Close that terminal pane and return to its previous editor buffer |
| `Ctrl-Q` or `Alt-Q` in an editor pane | Close the current editor UI. |

**Why this escape hatch is important:** A terminal pane must forward almost every key combination unchanged to the
shell or application running inside it. `Ctrl-W` is therefore the one
multitasking escape key that jsmdcui intercepts: it lets you leave the active
terminal without terminating the work inside it. Press it once to move to the
next pane in the current tab. Press it twice quickly to move to the next tab.

The double press is especially important in an all-terminal workspace. When
the current tab is the rightmost tab and every existing tab contains only
terminal panes, it creates a new editor tab instead of wrapping back to the
first terminal tab. In every other case it performs the normal next-tab cycle.
Use `Esc` only when you actually want to close the current terminal pane.

### Showing images

The Linux text console cannot draw pictures, so first start `bunterm`, the
graphical terminal on the framebuffer, and run the image commands inside it.
Start it on another virtual console so tty1 keeps the `bun-repl>` prompt for
hardware setup (`Ctrl+Alt+F1` goes back to it):

```sh
# Start the graphical terminal on VT 2 (same as bunterm /dev/tty2)
bunterm 2

# Show an image with the kitty graphics protocol (jsgotty --viu)
showimg /buninu/icon.png

# Render README.md with glow, then show icon.png
buninu-help

# Markdown view with its images in place
# cfg.net first to show that GitHub image
jsmdcui --allow-url README.md

# The mouse works in bunterm; --no-mouse leaves /dev/input alone
# (VT 3, since VT 2 already has the bunterm started above)
bunterm 3 -e jsmdcui --allow-url README.md
```

`bunterm` draws with Skia (CanvasKit) and understands the kitty graphics
protocol, so anything that speaks it — `showimg`, `jsmdcui`, `kitten icat`,
`timg` — shows images, alongside CJK text and colour emoji. The cursor moves
below a shown image, and images scroll with the text. When the program you
started exits, the console returns to text mode. `bunterm --help` has the
options; [graphics.md](graphics.md) describes how it is built. The image
needs a kernel with a framebuffer: build with `--linux-lts` or `--real`
(the default `linux-virt` builds one only as modules the image omits). The
aarch64 guest also needs a QEMU display; see
[What differs on aarch64](#what-differs-on-aarch64).

### Clipboard

`bunterm` supports copy and paste through OSC 52, so programs such as
`casty` and `jsmdcui` can use the clipboard. bunterm keeps nothing itself; it
passes every copy and paste to Buninu's `xclip -selection clipboard`. For
now that clipboard is a file, `$HOME/.xclip.clipboard`, read and written in
the ramdisk, so all bunterm sessions share it and it is gone after a reboot.
Left-drag selects text only when the application has not enabled mouse reporting.
Click the top-left **2×2 pixels** for **Copy / Paste**, **font − / +**, the VT
list and a local command field (`font 16`, `copy`, `paste`, `vt 2`, `help`).
Paste uses bracketed paste when the application requests it.
`bunterm --no-clipboard` disables both OSC 52 and menu clipboard actions.

See [Using bunterm](#using-bunterm) for the menu and Kitty keyboard support.

In `buninu-browser`, a website's Copy button can write text through
`navigator.clipboard.writeText()` after a user click or key press on HTTPS
or localhost. The browser controller prefers `xclip -selection clipboard`,
so copied text reaches the same clipboard used by bunterm and jsmdcui.
If no clipboard provider is available, the operation reports failure.
This is separate from selecting text and copying it with Casty's shortcuts.

For Chinese input, run the pinyin input method
[jspinyin](https://www.npmjs.com/package/@drxiaozhi/jspinyin) in a bunterm
that is not inside a chroot, so it uses Buninu's `xclip`:

```sh
jspinyin
```

- jspinyin → casty: press `Ctrl-C` in jspinyin to copy its result box, then
  `Ctrl-V` or `Ctrl-E paste` in casty pastes it through OSC 52.
- casty → jsmdcui / jspinyin: `Alt-C` in casty copies the selection through
  OSC 52, and `Ctrl-V` pastes it in jsmdcui or jspinyin, since jsmdcui reads
  from `xclip` first by default.

jspinyin also has **Clear / Restore** buttons. Clear saves the current result
before emptying it; Restore appends that saved text to the end of the result.
Restoring keeps the saved text, so repeated clicks can append it repeatedly.
The input panel's help link explains candidate selection and other controls.

### Playing YouTube with sound (experimental)

[jspulse](https://github.com/jjtseng93/jspulse), now a built-in, is a
PulseAudio-compatible sound server written for Bun. It runs natively in
Buninu, outside any chroot, and plays through ALSA. Chromium-based programs
such as `casty` inside the Debian chroot connect to it over `127.0.0.1`,
because a chroot shares Buninu's network. Several programs can play at once.

This assumes the Debian chroot and `casty` from
[Debian and Chromium with casty](#debian-and-chromium-with-casty) are already set up, with the
chroot shell on tty2. `bun x` needs network access; see
[Basic configuration](#basic-configuration).

1. **Load the sound drivers.** Press `Ctrl+Alt+F1` to go to the `bun-repl>`
   prompt on tty1 and run:

   ```js
   cfg.sound
   ```

2. **Open a native Buninu terminal.** Still on tty1, enter the Buninu shell
   with `start()`, then open another virtual console from that shell (see
   [Multitasking modes](#multitasking-modes)). Run the next two steps there,
   *not* inside the chroot:

   ```js
   start()
   ```

   ```sh
   bunterm 3
   ```

3. **Identify the sound card, set its volume, then test playback.** First
   list the ALSA cards and their mixer controls:

   ```sh
   jspulse --audio-info
   ```

   For built-in speakers or headphones plugged into the computer's audio
   jack, choose the **onboard analog audio** card. In the example with
   card 0 **HDA Intel HDMI**, card 1 **HDA Intel PCH**, and card 2
   **HDA NVIDIA**, try **card 1 (HDA Intel PCH)** first. Controls named
   `Speaker Playback`, `Headphone Playback`, `PCM Playback`, or
   `Master Playback` are useful clues for this output.

   Choose an **HDMI/DisplayPort** card instead when you want sound from a
   monitor or TV connected through that GPU. Intel HDMI and NVIDIA audio
   do not normally feed the computer's analog headphone jack. A USB headset
   or USB sound card should use its own USB audio card.

   Card numbers vary by machine; replace `1` below with the card connected
   to your intended output, then use the test tone to check it.

   ```sh
   jspulse --card 1 --volume 50
   jspulse --card 1 --play
   ```

   Setting a supported playback volume also unmutes its corresponding switch.
   HDMI cards may have no hardware playback volume control; in that case skip
   `--volume` and adjust the connected monitor/TV volume. This does not by
   itself mean HDMI playback is unavailable. The test tone checks the selected
   output; adjust the volume as needed.

4. **Start the sound server on the same card.** It keeps running in the
   foreground, so leave this terminal as it is; `Ctrl+C` stops it:

   ```sh
   jspulse --alsa --card 1

   # or start in the background
   jspulse --alsa --card 1 &
   ```

5. **Start casty with sound.** Press `Ctrl+Alt+F2` to return to the chroot
   shell, point PulseAudio clients at jspulse, and start casty:

   ```sh
   export PULSE_SERVER=127.0.0.1
   cd ~/casty/bin
   bun casty.js https://www.youtube.com
   ```

   Alternatively, the built-in `buninu-browser` runs directly in a native
   Buninu `bunterm`, outside the chroot, and uses the same running jspulse
   server. It is still in an early experimental stage, but can play an
   individual video, for example:

   ```sh
   buninu-browser https://youtu.be/jf-pn0a-Twk
   ```

   Playback may still fail or be unstable; this does not imply full YouTube
   compatibility.

If there is no sound, check step 4's terminal for errors, and make sure
`PULSE_SERVER` was exported in the same shell that started casty.

### Data and persistence

Buninu Linux runs from an in-memory initramfs. Changes to the default home
directory (`/buninu`), system configuration, and packages installed during a
session disappear after reboot unless saved to a mounted disk. `/tmp` is also
temporary. The boot image does not automatically save these changes back to
itself, and creating a directory under `/mnt` alone does not make it persistent.

To keep files, load storage drivers at the initial `bun-repl>` prompt, then
enter the shell:

```js
cfg.disk
start()
```

Mount an existing data partition (replace `/dev/sda1` with your partition),
then save or copy files into it:

```sh
mount /dev/sda1 /mnt/data --mkdir
mkdir -p /mnt/data/work
cp /buninu/notes.md /mnt/data/work/notes.md
cd /mnt/data/work
```

The copy example assumes you have already created `/buninu/notes.md`. Files
written under `/mnt/data` while the partition is mounted remain on that disk.
After reboot, mount the same partition again to access them. This does not
automatically restore your home directory, installed packages, or system settings.

Before unplugging the disk, close programs using it, leave its directories,
and unmount it successfully:

```sh
cd /
umount /mnt/data
```

## Commands inside /bin

| command | does | manual |
| --- | --- | --- |
| `buninu-linux-help` | render this buninu-linux README from `/usr/share/doc/buninu-linux/README.md` | `buninu-linux-help` |
| `buninu-browser` | early-stage, experimental JavaScript/WASM browser with the bundled casty terminal frontend; not yet a general-purpose browser replacement | `buninu-browser --help` |
| `buninu-land` | experimental software-rendered Wayland compositor with the bundled casty terminal frontend | `buninu-land --help` |
| `flea-qml` | Graphical file manager using Casty by default, with an optional `--wayland` frontend | `flea-qml --help` |
| `jspulse` | PulseAudio-compatible audio server and ALSA mixer controls; use `--alsa` on Buninu Linux | `jspulse --help` |
| `jspinyin` | Chinese pinyin input panel, opened with the system jsmdcui in TUI mode; not a system-wide input method | — |
| `mount` | `mount(2)` with type detection, `-o` parsing, `LABEL=`/`UUID=`, bind/move/remount; loads required filesystem and disk modules | `mount --help` → `/usr/share/doc/buninu-linux/mount.md` |
| `umount` | `umount2(2)` with `-l`, `-f`, `-R` | `umount --help` |
| `ip` | iproute2 grammar over `SIOC*` ioctls and `/proc/net`: `link`, `addr`, `route`, `neigh` | `ip --help` |
| `dhclient` | Reacquire DHCPv4 settings after expiry or when needed (`dhclient usb0`), then exit; also supports release | `dhclient --help` |
| `ping` | IPv4 ICMP / IPv6 ICMPv6 echo via Bun FFI; count, interval, timeout, deadline, payload size, TTL and source selection | `ping --help` |
| `ps` | composable process fields from `/proc`; also exports its snapshot and single-row formatter for other commands | `ps --help` |
| `top` | periodically refreshes the process snapshot and rows supplied by `ps` | `top --help` |
| `xdg-open` | open HTTP/HTTPS, `about:`, or an existing local file in buninu-browser on a new bunterm VT | `xdg-open --help` |
| `chvt` | Switch Linux VTs (`chvt 1` / `chvt 2`), including switching away from and back to bunterm | `chvt --help` |
| `poweroff` | sync pending writes and power off through the Linux reboot system call | `poweroff --help` |
| `reboot` | sync pending writes and restart through the shared Linux reboot logic | `reboot --help` |
| `tar` | create, extract, or list tar archives with gzip and zstd compression through `Bun.Archive` | `tar --help` |
| `gzip`, `gunzip`, `zcat` | compress or decompress gzip files, including decompression to stdout | `gzip --help` |
| `unzip` | list or extract ZIP archives, or write a member to stdout with `-p`; never writes through a symlink | `unzip --help` |
| `zip` | create a ZIP archive (`-r` recursive, `-y` keep links, `-0`–`-9` level, `-` for stdout) | `zip --help` |
| `truncate` | resize files, including sparse files | `truncate --help` |
| `dd` | copy blocks between files with offsets, size limits and sparse-output support | `dd --help` |
| `mkfs.fat` | format a FAT32 filesystem in a disk image | `mkfs.fat --help` |
| `mmd`, `mcopy`, `mdir` | create directories, copy files and list contents in a FAT image without mounting it; use `-i IMAGE` and `::/path` | — |
| `parted` | create and inspect GPT partitions in a disk image; script-mode subset | `parted --help` |
| `stripansi` | remove ANSI escape sequences from stdin, `-`, or one or more files and concatenate the results | — |
| `chroot` | `chroot(2)` into another root directory, mounting `/proc`, `/sys`, `/dev`, `/dev/pts`, `/run`, `/tmp` and `/etc/resolv.conf` for you; supports `-b HOST[:GUEST]` and `--shared-tmp`, with automatic cleanup on exit | `chroot --help` |
| `bunterm` | a graphical terminal on the framebuffer: Skia (CanvasKit) text with CJK, colour emoji, seamless box drawing, kitty graphics images, with the mouse working, wheel scrollback included (`--no-mouse` turns it off); xterm.js's emulator core over Bun's built-in PTY | `bunterm --help` |

Besides `bun` (and `sh`/`node` pointing at it), `/bin` includes the commands
above, implemented as Bun scripts or thin launchers for bundled packages.

For Debian/Alpine rootfs and Chromium examples, see
[Optional chroot and native binaries](#optional-chroot-and-native-binaries).

`ping -c 4 127.0.0.1` checks IPv4 connectivity; `ping -6 -c 4 ::1` checks
IPv6. `ping -c 10 -i 0.2 -W 1 HOST` adjusts count, interval and reply timeout.
The command uses ICMP sockets directly, with a raw-socket fallback when needed.
It supports Linux glibc/musl and native Android bionic through the shared libc
loader; `BUNINU_LIBC` remains an explicit override. Run
`bun test test/ping.test.js test/libc.test.js` to compare against the installed
system ping. See `ping --help` for permission requirements and supported flags.

### Buninu Browser (early-stage, experimental)

`buninu-browser` is still in an early stage. Websites may render incorrectly
or fail to load or play media; it is not yet a general-purpose browser
replacement. Run it inside `bunterm` (or another Kitty-graphics terminal).
The image bundles buninu-browser 0.12.16 and casty. The commands below use
the [pinned packages](scripts/npm-packages.md) without installing from npm.

By default, cookies and Web Storage stay in memory. To keep persistent
cookies, localStorage, IndexedDB and Cache Storage between browser launches,
run `env BUNINU_PERSISTENT=1 buninu-browser buninu.org`. The profile can
contain unencrypted login data. To keep it across reboots, store it on a
persistent filesystem.

```sh
# Open the Buninu website (requires network access)
buninu-browser buninu.org

# Open the browser's built-in audio test page
buninu-browser about:audio
```

For audio output, first load sound drivers with `cfg.sound` at the PID 1
REPL, then run `jspulse --alsa` in another terminal or use `jspulse --alsa &` to run in the background. In the browser terminal:

```sh
buninu-browser about:audio
```

For a trusted test website with a self-signed HTTPS certificate, disable
certificate verification for that invocation only:

```sh
env NODE_TLS_REJECT_UNAUTHORIZED=0 buninu-browser https://localhost:8443
```

This also disables verification for other requests made by that process and
its inherited child processes. Avoid exporting it globally; verification
remains enabled when this override is absent.

### Buninu Land (early-stage, experimental)

Run `buninu-land` inside `bunterm` (or another Kitty-graphics terminal) to
open the Wayland desktop. The compositor and Casty are bundled; startup
requires no npm download.

```sh
buninu-land
```

The launcher enables Casty's `--no-shortcuts`: page keys go to Land and its
clients instead of triggering Casty shortcuts. To quit the frontend, click
**@** at the left of the address bar, type `q`, and press Enter. Clicking the
address itself edits it; the bar displays the actual Wayland socket path.

With the bundled Casty inside bunterm or a Kitty-keyboard-capable jsgotty,
Super combinations and key releases are forwarded automatically:

| Shortcut | Action |
| --- | --- |
| Super+Arrow | Focus a window in that direction |
| Super+W / Super+Q | Ask the focused window to close |
| Super+F | Toggle fullscreen |
| Super+T | Toggle floating/tiling |
| Super+Alt+F | Toggle maximization on Land's single output |
| Super+Shift+Arrow | Swap with a tiled window in that direction |
| Alt+Tab / Alt+Shift+Tab | Cycle forward/backward through windows |
| Super+1–9 | Switch workspace |
| Super+Shift+1–9 | Move the focused window to that workspace and follow it |
| Super+- / Super+= | Shrink/grow horizontally; add Shift for vertically |

Resize increments are 100 logical pixels; add Alt for 25 or Ctrl for 300.
Tiled windows change the split ratio. These are the implemented window actions,
not the complete Omarchy desktop. Legacy terminals cannot reliably send Super;
Ctrl+Alt combinations now pass through to clients rather than acting as aliases.

**Client GPU acceleration:** first run `cfg.gpu` in the initial REPL before
opening bunterm (see [Optional client GPU acceleration](#optional-client-gpu-acceleration-cfggpu)).
Then run Land in bunterm with the render node for the GPU you want to advertise:

```sh
buninu-land -- --gpu=/dev/dri/renderD128
```

Replace that example node with the actual one; numbering can change at boot.
The client environment still needs working Mesa drivers and access to the same
render node. Clients in a chroot also need access to Land's Wayland socket.
The preset enables linear DMA-BUF import, deferred capture and 2 ms polling.
Bare `--gpu` enables the preset without selecting a DRM device. Land itself
still composites in software; only client rendering can use the GPU.
Driver support is limited: the tested Intel path worked, but the tested Nouveau
path produced blank/corrupt images. This does not guarantee NVIDIA support.

The socket directory defaults to `$TMPDIR`, or the system temporary directory
if `TMPDIR` is unset; an explicitly set `XDG_RUNTIME_DIR` takes precedence.
No environment setup is needed to launch the compositor.

In another terminal, set the Wayland client's `XDG_RUNTIME_DIR` to that socket
directory and `WAYLAND_DISPLAY` to the compositor's socket name (normally `wayland-buninu`;
additional instances use `wayland-buninu1`, `wayland-buninu2`, and so on),
then start a Wayland client. Clients inside a chroot can share the socket
with `chroot --shared-tmp` when the host's `TMPDIR` points to that directory.

The `/bin/buninu-land` launcher sets `CASTY_BROWSER` to
`/usr/lib/node_modules/buninu-land/compositor.js` and runs the bundled Casty.
`--casty` forwards arguments to Casty; `--headless`, `--help`, `--version`,
README options and reserved native frontends go through the package entry.
The package's CanvasKit WASM shares the system copy when byte-identical;
its loader and license files are retained.

### Archive tools and other examples

The small `tar` reads the archive's own headers for links and listing, so
extraction restores directories, hard links and every symbolic link —
including the absolute targets `Bun.Archive` refuses, which is what makes an
unpacked Alpine root filesystem usable — and `-t` lists every member, not
only regular files. Creation still follows the `Bun.Archive` boundary: it
stores regular files but not Unix metadata, links, or empty directories. It
supports gzip and Bun's built-in zstd, not xz or bzip2.

- Where provided, `--help` shows the command's help or renders its Markdown manual.
- The `bun x` examples below require network access: 
  * `bun x` downloads the requested program from the npm registry and runs it without installing it permanently. 
  * If they fail the 1st time, try `bun pm cache rm`
- Common examples:

```sh
mount /dev/sda1 /mnt --mkdir
mount -fv /dev/sda1 /mnt
mount -t tmpfs -o size=64M tmpfs /tmp/x
mount -t ntfs3 -o force /dev/sda3 /mnt/windows
umount /mnt
umount -R /mnt


# Clone a Git repository through bunproot
bun x bunproot --git clone https://github.com/jjtseng93/bunproot

# Read bunproot's Git manual without ANSI formatting in jmi
bunterm 2
bun x bunproot --git --readme | stripansi | jmi



ip link set eth0 up
ip addr add 192.168.1.50/24 dev eth0
ip route add default via 192.168.1.1

ip -br addr && ip route
ip addr replace 192.168.1.50/24 dev eth0
ip route replace default via 192.168.1.1

ps -eo pid,args
ps -ef
ps aux
pspac
top
top -b -n 1

poweroff
reboot

tar cvf /tmp/buninu.tar README.md package.json
tar tvf /tmp/buninu.tar
mkdir -p /tmp/buninu-copy
tar xvf /tmp/buninu.tar -C /tmp/buninu-copy

# Add z to create a gzip-compressed archive
tar czvf /tmp/buninu.tar.gz README.md package.json

# On another virtual console: a graphical terminal with CJK, emoji and images
bunterm 2
bunterm /dev/tty3 --font-size 13 -e bun /buninu/apps/jsmdcui/src/index.js --demo
```

The graphics stack behind `bunterm` — the framebuffer module, CanvasKit,
the fonts and the terminal — is described in [graphics.md](graphics.md).

## Optional chroot and native binaries

These optional examples download and run native Linux binaries, including
Debian/Alpine utilities and Chromium. They are outside Buninu Linux's
JS/WASM userspace-tooling approach and are not part of its default bundled
applications. Skip this section if you want to use only the JS/WASM tools.
The built-in `chroot` command itself is a Bun script; programs run inside
the selected root filesystem need not be JavaScript or WebAssembly.

A chroot shares the host kernel and is not a security sandbox. Use trusted
root filesystems and software. Downloads require network access. The
Debian and Alpine examples below target x86-64; chroot does not emulate
another CPU architecture.

### Debian and Chromium with casty

```sh
# Download and enter an x64 Debian rootfs
# Make sure you have run this already:
#   bunterm 2 --font-size 13
bun x bunproot --git --yes clone https://github.com/jjtseng93/js-udocker
cd js-udocker
bun udocker.js pull --platform=linux/amd64 debian:13
bun udocker.js create --name db debian:13
cd ~/.udocker/containers/db/ROOT
chroot . /bin/bash
apt update
apt install --no-install-recommends ca-certificates curl unzip chromium-headless-shell fonts-noto-cjk fonts-noto-color-emoji git
curl -fsSL https://bun.sh/install | bash
bun x bunmsh
# The original casty is
#   @sanohiro/casty
# below is a fork of mine
# fixing some issues and adding functions
cd
git clone https://github.com/jjtseng93/casty
cd casty/bin

bun casty.js buninu.org
# For sound in casty (YouTube), start jspulse first:
# see "Playing YouTube with sound (experimental)" under "Using Buninu Linux"
```

For audio setup, see
[Playing YouTube with sound (experimental)](#playing-youtube-with-sound-experimental).

### Alpine minirootfs

```sh
# Download and enter an x64 Alpine minirootfs
bun x bunproot --download-alpine-x64
mkdir alpine
cd alpine
tar xvf ../alpine-minirootfs-*-x86_64.tar.gz
cp $(which bun) bin
chroot .
apk add libgcc libstdc++
```

### An existing root filesystem

```sh
# Enter a root filesystem on a disk. /proc, /sys, /dev, /dev/pts, /run, /tmp
# and /etc/resolv.conf are mounted for you and removed again on exit
chroot /mnt
chroot /mnt /bin/bun --version
chroot -n /mnt /bin/sh        # skip automatic mounts (explicit -b still applies)
```


Share host files and directories with repeatable `-b` options, placed before
the root filesystem path:

```sh
# Mount a host directory at a different path inside the guest
chroot -b /home/user/project:/work /mnt /bin/sh

# Omit the guest path to expose the same absolute path inside the guest
chroot -b /home/user/project /mnt /bin/sh

# Share multiple paths, including individual files
chroot -b /home/user/project:/work -b /etc/hosts:/etc/hosts /mnt /bin/sh

# Share the host temporary directory, including Wayland sockets
export TMPDIR=/tmp
chroot --shared-tmp /mnt /bin/sh
# Equivalent to:
chroot -b "$TMPDIR:/tmp" /mnt /bin/sh
```

`--shared-tmp` expands to `-b "$TMPDIR:/tmp"` and replaces the automatic
`/tmp` tmpfs. `TMPDIR` must be set and its source path must exist. The option
does not rewrite environment variables inside the guest; set `TMPDIR=/tmp`
there if the host uses a different path. For Buninu Land clients, set the
guest's `XDG_RUNTIME_DIR=/tmp` and `WAYLAND_DISPLAY` to the compositor's socket
name, and ensure the host's `TMPDIR` is the directory containing that socket.

Host paths may be relative; guest paths must be absolute. Missing guest
mount destinations are created. Directories are bound recursively, and a
repeated destination uses the last argument. Bind failures abort setup and
clean up its mounts, even with `-k`. Normally mounts are removed when the
command exits; `-k` / `--keep-mounts` keeps them after a successful setup.
Use `-v` to report mounts and unmounts. Full details: `chroot --help` or the
[chroot manual](initramfs/usr/share/doc/buninu-linux/chroot.md).

## Environment and dependencies

The default JS build uses host Bun. The native build-tool dependencies below
apply to the [old shell build](#old-build-shell-tools), the optional Docker
shell toolchain, and the separate native hello-world example.

### Build environment

The baseline is the stock Debian 13 (trixie) OCI image, which is also what this
PRoot is; a dependency is anything that image does not already have.
`debian:13` and `debian:13-slim` carry the same 78 packages and identical
binaries in every `PATH` directory — slim only drops docs, man pages and
locales — so `debian:13-slim` is the better starting point at 105 MB against
149 MB, and the list below is the same either way.

The base image already provides `bash`, GNU `tar`, `gzip`, `sha256sum`,
`mknod`, `find`, `sort`, `mkdir`, `mktemp`, `cp`, `rm`, `chmod`, `truncate`,
`dd`, `printf`, `awk` and `dirname`, all used by these scripts as they are.
Everything else has to be added.

### Buninu Linux ([Section 2](#2-buninu-linux-bun-as-pid-1))

Buninu Linux needs no compiler: Bun is downloaded as a prebuilt binary and the
UKI is assembled with `objcopy`.

```sh
apt install binutils-mingw-w64-x86-64 cpio curl dosfstools fakeroot mtools parted unzip
```

* **`binutils-mingw-w64-x86-64`** — `x86_64-w64-mingw32-objcopy` appends the
  `.osrel`, `.cmdline`, `.linux` and `.initrd` sections to the EFI stub, and
  `x86_64-w64-mingw32-objdump` reads `ImageBase` back out of it. Both need a
  PE-aware binutils: the ELF `objcopy` cannot write these sections, and
  `llvm-objcopy` rejects `--change-section-vma`.
* **`cpio`** — writes `build/initramfs.cpio.gz`. The scripts pass
  `--owner=0:0 --reproducible`, so it has to be GNU cpio rather than a busybox
  applet.
* **`curl`** — fetches the Alpine `.apk` packages and the Bun release zip.
* **`dosfstools`** — `mkfs.fat` formats the ESP, and its `-h` hidden-sector
  count has to match the sector the partition starts at.
* **`fakeroot`** — lets `mknod` and `cpio` record root-owned character devices
  in the archive without real root, which PRoot cannot grant.
* **`mtools`** — `mmd` and `mcopy` create `/EFI/BOOT` inside the FAT image and
  copy the UKI in, without a mount or a loop device.
* **`parted`** — writes the protective MBR, the primary and backup GPT, and the
  ESP partition entry with its type GUID.
* **`unzip`** — extracts the `bun` binary from the release zip.
* **`bun`** (or **`node`**) — runs `index.js` in the build environment. 
  + Under bun, `--readme` renders the Markdown; under node it is printed as-is.

### Hello world ([Section 1](#1-hello-world))

The hello-world EFI application needs the C/PE toolchain plus the shared disk
image tools:

```sh
apt install clang lld dosfstools mtools parted
```

* **`clang`** — compiles `hello/hello.c` to a PE32+ object with
  `--target=x86_64-pc-win32-coff`. It resolves to `clang-19` on trixie.
* **`lld`** — provides `lld-link`, which links `hello/hello.obj` into an EFI
  application with `/subsystem:efi_application`. It resolves to `lld-19` on
  trixie.
* **`dosfstools`**, **`mtools`** and **`parted`** — create the FAT ESP and wrap
  it in the GPT `vda.img` through the shared `build-image.sh`.

### Retired native bootstrap

The retired `test/build-init-bootstrap.sh` also needs `clang lld`. It compiles
the historical freestanding x86-64 `/init`; the current Buninu Linux path does
not use or compile it.

## Old build (shell tools)

These are the previous native-toolchain build instructions, retained as an
optional alternative to the default JS tools. Set `BUNINU_JS_TOOLS=0`
explicitly to use them. The documented environment is Debian 13 under Termux
PRoot or a regular Debian/Ubuntu installation; the Alpine route is experimental.
Missing shell build tools are reported before the selected stages run.

- For a source checkout, clone into the Termux home so native Termux and PRoot
  can share it; `~` differs between them, but the absolute path is the same.
- Before anything, install Bun in Debian/Alpine first:

```sh
# Debian/Ubuntu
apt update
apt install curl unzip

# Alpine
apk update
apk add curl unzip bash libgcc libstdc++

curl -fsSL https://bun.sh/install | bash
```

### Old build directly with bun x

Install the build tools, enter a directory where you want to keep the
finished image, then run the published package:

```sh
# Debian/Ubuntu
apt install binutils-mingw-w64-x86-64 cpio curl dosfstools fakeroot mtools parted unzip

# Alpine
apk add bash coreutils tar curl unzip parted dosfstools mtools libgcc libstdc++

mkdir -p /data/data/com.termux/files/home/buninu-build
cd /data/data/com.termux/files/home/buninu-build

export PATH=$HOME/.bun/bin:$PATH
export BUNINU_JS_TOOLS=0

bun x buninu-linux --version

# Debian/Ubuntu
bun x buninu-linux -fb --real --export

# Alpine: use JS for cpio and UKI assembly within the shell pipeline
export BUNINU_JS_CPIO=1
export BUNINU_JS_UKI=1
bun x buninu-linux -fb --real --export
```

`--export` copies the completed `vda.img` out of bunx's package directory into
the invocation directory as `buninu-linux-<version>.img`.

### Old build from a source checkout

In native Termux:

```sh
git clone https://github.com/jjtseng93/buninu-linux.git ~/buninu-linux
```

In Debian 13 under PRoot:

```sh
apt install binutils-mingw-w64-x86-64 cpio curl dosfstools fakeroot mtools parted unzip
cd /data/data/com.termux/files/home/buninu-linux
BUNINU_JS_TOOLS=0 bun ./index.js -fb --real --export
```

This fetches the pinned inputs, selects the physical-hardware modules, builds
`vda.img`, and exports `buninu-linux-<version>.img`. Continue with
[Write the image to a USB drive](#write-the-image-to-a-usb-drive).

## Implementation details

### 1. Hello world

- `hello/hello.c` is a freestanding PE32+ EFI application installed at the
  removable media fallback path `EFI/BOOT/BOOTX64.EFI`.
- It's a smoke test rather than the complete Buninu Linux

```sh
./hello/build-hello.sh   # in PRoot
./build-image.sh         # in PRoot
sudo dd if=vda.img of=/dev/sdX bs=4M conv=fsync status=progress
```

After verifying `/dev/sdX` is the whole destination USB device, boot it on the
physical x86-64 UEFI machine. It writes `Hello world from x64 UEFI!` to the
firmware console and waits; press any key to return to the firmware interface.

`build-image.sh` is shared with [Section 2](#2-buninu-linux-bun-as-pid-1) — see [Disk layout](#disk-layout).

### 2. Buninu Linux: Bun as PID 1

An unsigned x64 Unified Kernel Image assembled from official Alpine packages,
with Bun as the init process, replaces the hello-world application:

```sh
# physical-machine image, in PRoot Debian
bun ./index.js -fb --real --export

# bun x buninu-linux -fb --real --export
```

`index.js` is the single entry point (`npm run fetch` and `npm run pack` call
it too). Its physical-image stages run as fetch → build:

#### Build flags

Fetch and build default to JS tools. Host Bun is required for npm extraction.
Only `BUNINU_JS_TOOLS=0`, `off` or `false` disables this route (case-insensitive,
with surrounding whitespace ignored); unset or empty values keep it enabled.
JS tools bypass Docker, even with `--docker`. To use the container toolchain,
run `BUNINU_JS_TOOLS=0 bun index.js -fb --docker`. The run stage still uses
`run-qemu.sh` and host QEMU.

| flag | runs | use it when |
| --- | --- | --- |
| `-f`, `--fetch` | `scripts/fetch.js` by default; shell route: `fetch-alpine.sh`, `fetch-bun.sh`, `fetch-npm.sh` | first clone, or after bumping a pinned version |
| `-b`, `--build` | `scripts/build.js` by default; shell route: `build-uki.sh`, `build-image.sh` | after editing `initramfs/init.js` or the kernel command line |
| `--arch ARCH` | explicitly selects `x86_64` (default for fetch/build) or `aarch64`; a bare `-r` detects the last built UKI | building or running a particular guest architecture |
| `--docker` | with JS tools disabled, `-f`/`-b` inside the container from `Dockerfile` (automatic on macOS in shell mode) | use the shell toolchain without installing it on the host |

`--export` is a post-build option: after `-b` finishes, it copies `vda.img` to
the directory where the command was invoked as
`buninu-linux-<version>.img` (`buninu-linux-<version>-aarch64.img` for
`--arch aarch64`). It therefore requires `-b`/`--build` and is the
recommended way to retain an image produced through npx/bunx:

```sh
bun x buninu-linux -fb --real --export
```

`--linux-lts` selects Alpine's general-purpose LTS kernel. `--real` implies
`--linux-lts` and builds for physical hardware: it makes `tty0` the primary
console and includes xHCI/USB HID, common wired NIC, Android USB-tethering,
storage and ACPI power modules needed by typical laptops and desktops.

For real hardware, `-fb --real` is the complete image pipeline and
`-b --real` is the edit-and-rebuild loop. Before starting, `index.js` checks
that every required tool is on `PATH` and lists what is missing instead of
failing halfway. The shell scripts do the actual work and each still runs on
its own.

```text
index.js                  entry point: -f / -b / -r / --arch / --docker / --export / --linux-lts / --real
Dockerfile                Debian-based oven/bun:1.4.5 plus the shell build toolchain
fetch-alpine.sh           [fetch]  kernel, EFI stub, musl, network/input/display modules
fetch-bun.sh              [fetch]  Bun, libstdc++, libgcc
fetch-npm.sh              [fetch]  pinned browser, land, casty, flea-qml, jspulse and jspinyin tarballs (download only)
build-uki.sh              [build]  UKI; calls scripts/pack-initramfs.sh
build-image.sh            [build]  GPT disk image; shared with the hello-world EFI
run-qemu.sh               [run]    QEMU q35 (x86_64) or virt (aarch64), KVM/HVF/TCG
scripts/arch.sh           per-architecture pins, hashes and names, sourced by all of the above
scripts/fetch.sh          hash-checked download helper, sourced by fetch-*.sh
scripts/pack-initramfs.sh cpio archive with the device nodes
hello/                    hello-world EFI: hello.c and build-hello.sh (x86_64 only)
test/                     the retired C bootstrap and its build script (x86_64 only)
test/host/                build-and-boot test on a fresh Linux amd64/arm64 host, in Docker
initramfs/                init.js, commands, userspace: the same for every architecture
native/<arch>/            musl and the GCC runtime (committed); bun and modules (fetched)
```

The `--real` inputs are Alpine v3.24 `linux-lts-6.18.68-r0`, musl `1.2.6-r3`,
`systemd-efistub-260.2-r0`, `libstdc++`/`libgcc` `15.2.0-r5`, and Bun 1.4.5
`linux-x64-musl-baseline`. The aarch64 guest uses the same versions from
Alpine's aarch64 repository and Bun's `linux-aarch64-musl`. There is no BusyBox
or conventional native userland; Bun and the JavaScript-based Buninu userspace
provide the commands.

Every step is idempotent and `-f` re-downloads nothing: `scripts/fetch.sh`
treats each pinned SHA-256 as the cache key, so a file already in
`downloads/<arch>/` with the right hash is used as-is, and anything missing, truncated, stale or
tampered with is fetched again and has to pass the same hash before a script
extracts from it. Bumping a version changes both the file name and the hash, so
it always refetches.

The five application packages and their exact versions are pinned in
[`scripts/npm-packages.md`](scripts/npm-packages.md), the authoritative list
for this image. Fetch never resolves `latest` or a version range at runtime.
Each registry tarball was checked against its published SHA-512 integrity
before its SHA-256 was recorded in that shared pins file.

The manifest uses fixed YAML-compatible blocks: a double-quoted
`"package@version":` header, followed by two `  - ` lines containing the
registry URL and `sha256:HEX`. Blank lines and `#` comments are allowed.
The `.md` extension lets `bun scripts/npm-packages.md` display the list.
Bun parses it with `Bun.YAML.parse`; Node and shell also support the same
strict format without installing a YAML parser. Cache filenames are derived
from the package name and version, preserving the existing cache names.

Both fetch routes download them directly from `registry.npmjs.org` into
`downloads/npm/`, shared by x86_64 and aarch64, and verify the pinned SHA-256
on cache hits as well as downloads. No npm/Bun package installation,
lifecycle scripts or dependency resolution runs during fetch.

At pack time, `scripts/stage-npm.js` (JS tools) or `scripts/stage-npm.sh`
(shell tools) rechecks SHA-256 and extracts each archive with one leading
component removed into the staging tree's `/usr/lib/node_modules/<package>`.
Scoped names retain their `@scope/name` directories. No install scripts or
dependency resolution run. JS extraction uses the initramfs JS `tar` and
requires a host Bun; shell/Docker extraction uses the host `tar`, without Bun.
The source `initramfs/` and project `package.json` are not modified by packing.

The image gets `/usr/lib/package.json` with the five exact dependencies and
standard `node_modules/.bin` links. This reserves a normal package-manager
layout for later `cd /usr/lib` and `bun i --backend=copyfile`; no lockfile is
fabricated. `bun i` alone retains the pinned versions, not newer releases.
Persistence across boots and a package-update command are not implemented here.

Only `buninu-browser` excludes `package/usr/lib/canvaskit` and
`package/usr/share/fonts` when unpacked; `usr/README.md` and other contents
are retained. The distribution's
`/bin/buninu-browser` launcher creates missing resource directories and relative
links on startup: package `usr/lib/canvaskit` points to `/lib/canvaskit`, and
package `usr/share/fonts` points to `/usr/share/fonts`. Existing resources are
left untouched, including resources restored by a later npm installation.
The launcher runs the packaged casty directly, without `bunx`/`npx` downloads;
other frontends/options are delegated to the package launcher. Use this
distribution command for resource setup; calling the npm entry directly
bypasses the hook. The extracted packages are otherwise unmodified, including
their license/source files. This step does not start services or integrate
jspinyin into the terminal.

`/bin/jspulse` directly imports its installed package entry from
`/usr/lib/node_modules`. `/bin/jspinyin` instead starts the system jsmdcui
at `/buninu/apps/jsmdcui/src/index.js` with `--tui`, passing the user's arguments followed
by `/usr/lib/node_modules/@drxiaozhi/jspinyin/im.md`. It bypasses the upstream
`bun x jsmdcui` launcher, so launching this command does not download jsmdcui.
Both are small, executable JavaScript files, with no shell wrapper.
Run `jspulse --alsa` or `jspinyin` from the terminal.

To fetch only these application archives:

```sh
bun scripts/fetch-npm.js     # built-in fetch; also works with Node.js
./fetch-npm.sh              # curl + sha256sum, including inside Docker
```

#### Build pipeline

The primary `bun ./index.js -fb --real` pipeline runs the steps below in order;
each writes files the next one reads. When selected, `--export` runs afterward
and copies the final `vda.img` to the invocation directory.

##### Pipeline inputs and outputs

| script | reads | writes |
| --- | --- | --- |
| `fetch-alpine.sh` | Alpine CDN | `kernel/<arch>/vmlinuz-<flavor>`, `kernel/<arch>/linuxx64.efi.stub` (`linuxaa64.efi.stub`), `native/<arch>/lib/ld-musl-<arch>.so.1`, and the selected network, storage, input, power and filesystem modules under `native/<arch>/lib/modules/` with trimmed module indexes |
| `fetch-bun.sh` | GitHub, Alpine CDN | `native/<arch>/bin/bun`, `native/<arch>/lib/{libc.musl-<arch>.so.1,libstdc++.so.6,libgcc_s.so.1}` |
| `fetch-npm.sh` / `scripts/fetch-npm.js` | npm registry, fixed URLs and SHA-256 in `scripts/npm-packages.md` | `downloads/npm/*.tgz`; pack later extracts into `/usr/lib/node_modules` |
| `scripts/pack-initramfs.sh` | `initramfs/`, then `native/<arch>/` over it | `build/initramfs.cpio.gz` |
| `build-uki.sh` | that archive, kernel, stub | `build/cmdline`, `build/os-release`, `vda/EFI/BOOT/BOOTX64.EFI` (`BOOTAA64.EFI`) |
| `build-image.sh` | `vda/EFI/BOOT/BOOTX64.EFI` (`BOOTAA64.EFI`) | `vda.img` |

`build-uki.sh` calls `scripts/pack-initramfs.sh` itself, so that one is rarely
run directly.

The stages nest — the initramfs is baked into the UKI, and the UKI into the
disk image — so a one-line edit to `initramfs/init.js` still needs both of:

```sh
bun ./index.js -b --real
```

The kernel command line works the same way: `build-uki.sh` writes it to
`build/cmdline` and compiles it into the UKI. Nothing reads it from disk at
boot.

#### UKI layout

`build-uki.sh` appends sections to systemd's architecture-specific EFI stub
with `objcopy`, at calculated VMAs because `objcopy` will not lay them out for
you. The following sizes and offsets describe the current x86_64 `--real`
image; aarch64 uses `linuxaa64.efi.stub`, whose larger stub moves `.osrel` and
`.cmdline`, and every build measures the inputs to prevent overlap:

##### UKI sections

| section | offset from image base | contents | size |
| --- | --- | --- | --- |
| `.text` | +0x0 | the stub itself | 66 KB |
| `.osrel` | +0x20000 | `build/os-release` | 78 B |
| `.cmdline` | +0x30000 | `build/cmdline` | 136 B |
| `.linux` | +0x2000000 | `kernel/x86_64/vmlinuz-lts` | 14.5 MB |
| `.initrd` | +0x3000000 | `build/initramfs.cpio.gz` | 44.6 MB |

The current x86_64 `--real` result is a single 59.3 MB PE32+ file holding the
kernel, initramfs and command line. Other architectures, flavors and source
revisions can produce different sizes.

#### Disk layout

`build-image.sh` needs no mount, no loop device and no root privilege. It
formats a standalone FAT32 image, fills it with mtools, builds the GPT with
`parted`, and `dd`s the filesystem into the partition with
`conv=notrunc,sparse`. The `mkfs.fat -h 2048` matters: the FAT hidden-sector
count has to match the sector the partition will start at, or some firmware
rejects the volume.

```text
LBA 0              protective MBR
LBA 1..33          primary GPT
LBA 2048..262110   ESP, FAT32 "EFIBOOT", type GUID C12A7328-F81F-11D2-BA4B-00A0C93EC93B
                     /EFI/BOOT/BOOTX64.EFI     x86_64 UKI
                     /EFI/BOOT/BOOTAA64.EFI    aarch64 UKI (in an aarch64 image)
LBA 262111..       backup GPT
```

At least 128 MiB sparse, growing automatically with the EFI payload (64 MiB
increments, with room for FAT metadata and free space), 1 MiB-aligned, with
34 sectors reserved at the end for the
backup GPT. `EFI/BOOT/BOOTX64.EFI` and `EFI/BOOT/BOOTAA64.EFI` are the
architecture-specific removable-media fallback paths, so matching firmware
runs the one present in the image without any NVRAM boot entry.

#### Real-hardware boot details

The physical boot chain is firmware → the UKI stub → its embedded
`.linux`/`.initrd`/`.cmdline` sections → kernel → `rdinit=/bin/bun`.
`--real` uses Alpine `linux-lts`, includes the xHCI and USB HID module chain,
and, with the currently pinned kernel, embeds this complete command line:

```text
console=ttyS0,115200 console=tty0 REAL_MACHINE=1 panic=0 PATH=/bin KERNEL_RELEASE=6.18.68-0-lts rdinit=/bin/bun -- -e import('/init.js')
```

Serial kernel logging is retained, while the final console makes
`/dev/console` and the Bun REPL use the physical display and keyboard. This
path has been tested successfully on real hardware.

#### QEMU development

This optional path has been tested in native Android Termux and in an Ubuntu
24.04 cloud VM with QEMU 8.2.2, TCG and OVMF. In native Termux, install the
runner separately from the PRoot build dependencies:

```sh
pkg install qemu-system-x86-64
```

That package supplies OVMF at `$PREFIX/share/qemu/edk2-x86_64-code.fd`, next to
QEMU's own binary, which is where `run-qemu.sh` looks after `OVMF_FILE` and
Debian's `/usr/share/OVMF/OVMF_CODE_4M.fd` (Homebrew's `share/qemu` is found
the same way). Build without `--real`; this selects Alpine `linux-virt`, omits the physical-hardware
module set, and puts `ttyS0` last so serial stdio owns `/dev/console`:

```text
console=tty0 console=ttyS0,115200 panic=0 PATH=/bin KERNEL_RELEASE=6.18.68-0-virt rdinit=/bin/bun -- -e import('/init.js')
```

Build and boot it with:

```sh
bun ./index.js -fb

# When running inside PRoot with Termux's native qemu-system-x86_64,
# put it on PATH; its OVMF is found next to it:
PATH="/data/data/com.termux/files/usr/bin:$PATH" \
bun ./index.js -r
```

If QEMU is installed inside the current Debian environment instead, plain
`bun ./index.js -r` is sufficient; `run-qemu.sh` will use Debian's OVMF path.

`bun ./index.js -r` runs `run-qemu.sh`, which boots `vda.img` on q35 (the
aarch64 image on `virt`) with 1 GiB, a virtio disk, virtio-net user
networking, no display, and the first serial port on stdio. It uses KVM or
Hypervisor.framework when the guest matches the host CPU and TCG otherwise;
see [Build and test with QEMU on macOS or Linux](#build-and-test-with-qemu-on-macos-or-linux). Anything after `--` is appended to the QEMU command line. Ctrl-C
quits QEMU. Leaving the REPL does not end the session: `init.js` restarts it,
because a PID 1 that exits panics the kernel.

The QEMU-only CLI stage is `-r`/`--run`; `-fbr` is the full virtual pipeline,
`-br` is its edit-and-boot loop, and arguments after `--` are passed through
verbatim, for example `-r -- -m 1G`. The corresponding repository entry is
`run-qemu.sh`. To smoke-test the [Section 1](#1-hello-world) EFI hello-world image instead, build
it and run the same `-r` stage; OVMF exposes its console over COM1.
The legacy `fetch-plus-build.sh` wrapper is equivalent to the virtual `-fb`
stages and does not select `--real`. `npm start` invokes the run stage.

For an even shorter initramfs loop, bypass the UKI and disk image:

```sh
qemu-system-x86_64 -machine q35,accel=tcg -cpu max -m 512M \
    -kernel kernel/x86_64/vmlinuz-virt -initrd build/initramfs.cpio.gz \
    -append "console=ttyS0,115200 panic=0 PATH=/bin rdinit=/bin/bun -- -e console.log(1+1)" \
    -nic user,model=virtio-net-pci -display none -serial stdio -no-reboot
```

Only `./scripts/pack-initramfs.sh` must be rerun between these tests. A panic
parks the guest because of `panic=0`, so press Ctrl-C. This shortcut does not
exercise the UKI stub, GPT, physical console or hardware drivers; validate the
result afterward with `bun ./index.js -b --real` on the real UEFI path.

##### QEMU networking

The NIC is QEMU user-mode networking (SLIRP): the guest is `10.0.2.15/24`
behind a NAT with `10.0.2.2` as gateway and `10.0.2.3` as DNS, so it can reach
out — `fetch example.com` at boot proves it — but nothing reaches in unless a
port is forwarded. `PORTS` does that, space-separated, as `host[:guest]` with
`guest` defaulting to `host`:

```sh
PORTS="18080" bun ./index.js -r           # host 127.0.0.1:18080 → guest :18080
PORTS="18080 2222:22" bun ./index.js -r   # …plus host 127.0.0.1:2222 → guest :22
```

`run-qemu.sh` turns each entry into `hostfwd=tcp:127.0.0.1:H-:G`. Two things
follow from how SLIRP forwards:

* The host side binds `127.0.0.1` only, so nothing is exposed on the device's
  own network interfaces. Drop the address (`hostfwd=tcp::H-:G`) to change
  that.
* A forwarded connection arrives at the guest's `eth0` address, so the service
  inside has to listen on `0.0.0.0` (or `10.0.2.15`). One bound to the guest's
  own `127.0.0.1` gets no traffic from outside; verified with two servers on
  forwarded ports, one on each address.

The guest's `127.0.0.1` still works for anything inside the guest: `init.js`
brings `lo` up right after mounting, which is when the kernel assigns
`127.0.0.1/8`. Without that step every bind to `127.0.0.1` fails with
`EADDRNOTAVAIL`.

Two things to expect:

* **Booting modifies `vda.img`.** The firmware is attached read-only and has no
  separate variable store, so OVMF persists its NV variables as `/NvVars` on
  the ESP. `git status` reports `vda.img` as modified after every boot.
* **QEMU write-locks `vda.img`.** A second instance fails with `Failed to get
  "write" lock`; copy the image first if you want two at once.

#### Command implementation

The `/bin` commands described earlier are Bun scripts built on two shared
modules in `/lib`. `--help` uses `Bun.markdown.ansi` to render the Markdown
manual with hyperlinks, and prints the page's absolute path at the end so it
can be read or edited directly. The shared pieces are:

* `/lib/dlopen.js` — one `bun:ffi` binding to `/lib/libc.musl-<arch>.so.1`
  (`mount`, `umount2`, `ioctl`, `socket`, `sync`, `reboot`, `syscall`, …), `errno`/`strerror`,
  a `SysError` class and the `showDocument()` helper behind every `--help`.
  `process.arch` picks the libc file name and the `finit_module` syscall
  number, the only raw syscall the commands make. `init.js` keeps its own copy of the binding because it runs before `/proc`
  exists and cannot import anything.
* `/lib/modprobe.js` — `modprobe(name)` resolves `modules.alias` and
  `modules.dep` under `/lib/modules/<release>/` and calls `finit_module`
  for each dependency in order. The kernel has no `/sbin/modprobe` to call
  here, so `mount` preloads `ext4`+`jbd2`, `vfat`+NLS tables, `ntfs3`,
  `sd_mod`, `nvme`, and so on itself.

Which modules the image carries is the list in `fetch-alpine.sh`; the
`select_module` helper there pulls in dependencies from Alpine's
`modules.dep`, and `--real` adds common storage paths (`sd_mod`, `ahci`,
`ata_generic`, `pata_acpi`, `nvme`, Intel `vmd`, `usb-storage` and `uas`),
the wired NICs, Android USB-tethering drivers and the ACPI power drivers. Alpine's
kernels build all of these as modules; a self-built kernel with them `=y`
works the same way, the loaders just find nothing to load.

#### Bunterm image transport

Native bunterm advertises its preferred raw pixel format from the framebuffer bitfields: BGRA or RGBA for supported 32-bit layouts, otherwise PNG. Updated Casty, buninu-browser and Land negotiate this automatically over shared-file Kitty transport; BGRA uses the private format `f=1111970369`, RGBA uses standard `f=32`. Other terminals and jsgotty retain their existing protocol.

Raw temporary frames use mmap when available. bunterm releases each mapping as soon as the parser, renderer and in-flight packet handler have all finished with it, avoiding batches of old frames being reclaimed in a later GC pause. Shared placements retain their image; unsupported immediate release falls back to garbage collection.

#### Reaching JavaScript with nothing mounted

The default `--real` image embeds this kernel command line (shown for the
currently pinned LTS release):

```text
console=ttyS0,115200 console=tty0 REAL_MACHINE=1 panic=0 PATH=/bin KERNEL_RELEASE=6.18.68-0-lts rdinit=/bin/bun -- -e import('/init.js')
```

The physical display (`tty0`) is the final console and therefore owns PID 1's
standard streams; serial logging remains available on `ttyS0`. The kernel
execs `/bin/bun` itself, with nothing native in between, and `init.js` mounts
`/proc`, `/sys`, `/dev`, `/tmp` and `/dev/pts` through `bun:ffi` as its first
action. Everything before `--` needs an `=`, because the kernel appends
any bare word to the init argv instead of treating it as an environment
assignment; everything after `--` becomes `argv[1..]` verbatim, with `argv[0]`
set to the `rdinit=` path. Parameter order is otherwise free, so `rdinit=` is
placed last and the tail of the line reads as the `bun -e …` it turns into.

Two separate things have to be true for this to work.

**The entry point must be `-e`, not a file.** `bun /init.js` opens the entry
file and then `readlink("/proc/self/fd/N")` to canonicalize it
(`maybe_open_with_bun_js` in `src/runtime/cli/run_command.rs`); it gives up
when that fails, which is what a /proc-less boot runs into. `-e` never opens an
entry file, so it skips that step. Bun's startup does *not* resolve
`/proc/self/exe` — that is memoized behind `process.execPath`/`process.argv[0]`
and falls back to `argv[0]` — and the remaining `/proc` reads during startup
(`vm/overcommit_memory`, `vm/mmap_min_addr`, `self/cgroup`, `self/statm`) are
all non-fatal.

**`/dev/urandom` must exist before Bun starts.** JSC's `OSRandomSource` calls
`CRASH()` when it cannot open it, and as PID 1 that is an instant kernel panic:

```text
panic(main thread): abort() called
traps: bun[1] trap invalid opcode
Kernel panic - not syncing: Attempted to kill init!
```

Nothing has mounted devtmpfs at that point, so `scripts/pack-initramfs.sh`
records `urandom` — along with `console`, which the kernel opens as init's
fd 0/1/2 before the exec, and a few other harmless nodes — directly in the
cpio archive.
For `--real`, `tty0` is listed last among the `console=` arguments so the
physical display owns `/dev/console`; `ttyS0` remains available for serial
kernel logs.

The initramfs holds no `/init`; the kernel reaches Bun through `rdinit=` alone.
The retired native bootstrap is kept in `test/build-init-bootstrap.sh`, which
rebuilds it as `/init` — useful for mounting something before Bun starts, or
for bisecting a boot failure by exec'ing Bun with different arguments. Build
it, repack, and boot it with `rdinit=/init`. Varying which filesystems such a
bootstrap mounted before the exec is how the `/dev/urandom` requirement above
was found.

#### What init.js does

It installs signal handlers, loads a separate physical copy of musl through
`bun:ffi`, mounts `/proc`, `/sys`, `/dev`, `/tmp` and `/dev/pts` (without
the devpts mount every pty open fails with `ENODEV`, since `/dev/ptmx`
resolves through `/dev/pts/ptmx`), turns Num Lock on, prints a greeting, and
starts `node:repl`. The kernel starts every virtual console with Num Lock
off, so the keypad would type arrows instead of digits; init sets it through
`KDSKBLED` on each console that exists, as the current state and as the state
a console is reset to. A console first activated later — `Ctrl-Alt-F3` on a
fresh boot — starts from the kernel default again, and `numlock()` in the REPL
(or `numlock(false)`) applies the setting to every console again.
Submitting an empty or whitespace-only REPL line prints the welcome message
and the available `cfg` getters again. The loader and libc paths
contain identical bytes but are deliberately distinct inodes:

```text
/lib/ld-musl-x86_64.so.1      /lib/ld-musl-aarch64.so.1
/lib/libc.musl-x86_64.so.1    /lib/libc.musl-aarch64.so.1
```

Calling `dlopen` on the same musl inode that is already acting as Bun's loader
deadlocks, while the independent physical libc works. It provides `mount`,
`waitpid`, networking calls, and the generic `syscall` entry point, so no
custom `libinit.so` is needed.

On a `--real` boot, init starts `/etc/resolv.conf` with `1.1.1.1` and
`8.8.8.8`; these are initial public resolvers until the user replaces them
with DNS appropriate for the local network. Hardware networking remains down
until `cfg.net` loads the packaged drivers and attempts DHCP configuration.
Manual address and route configuration with `ip` remains available.

`cfg.net` starts DHCP in the background for every detected non-loopback interface.
It returns immediately; failures and acquisition timeouts are logged without
interrupting init. Each client exits after configuring its lease; no renewal process stays running.
Repeated `cfg.net` calls do not launch duplicate active clients. Route metrics
start at 100; only the first interface updates DNS, leaving the init fallback
resolver available if it cannot acquire a lease.

After a lease expires or when network settings need to be obtained again,
run `dhclient usb0` (or `dhclient eth0`, depending on the interface name).
This is not an extra step after successful automatic configuration by `cfg.net`.
`dhclient` exits after configuration; `-timeout 20` limits acquisition to 20
seconds. Leases do not renew automatically. For manual static configuration,
see [Basic configuration](#basic-configuration).

On a `--real` image the REPL also offers the getter-based `cfg` namespace:
`cfg.net`, `cfg.disk`, `cfg.power`, `cfg.sound`, `cfg.gpu` and `cfg.all` run as soon as the property is read, without
parentheses. `cfg.net` loads every packaged network module (including PHY and bus support),
then reads the `modalias` of every PCI and USB network device, matches it
against the `pci:`/`usb:` lines
`fetch-alpine.sh` kept in `modules.alias` and lists the interfaces. `cfg.disk`
loads the packaged SATA/PATA/SCSI, NVMe/VMD and USB storage stacks so
their disks and partitions appear in `/dev`, then lists `/sys/class/block`. `cfg.all`
attempts every packaged module **except GPU modules** and recursively loads its
declared dependencies. `--real` ships Intel `e1000`/`e1000e`/`igb`/`igc`,
Realtek `r8169`, Atheros `alx`, Broadcom `tg3`, common USB dongles, and
`rndis_host`/`cdc_ether`/`cdc_ncm`/`cdc_eem`/`cdc_subset`/`zaurus` for Android
USB tethering. `cfg.net` unconditionally attempts all of these packaged
network modules. `cfg.sound` likewise unconditionally attempts every packaged
module below `kernel/sound/`, then lists `/dev/snd`; it does no hardware probe.

The packaged sound set covers QEMU ES1371/HDA and common PC HDA/HDMI and USB
audio where the selected kernel flavor provides them. `cfg.power` loads the ACPI
`battery`, `ac`, `button` and `thermal` modules through `/lib/modprobe.js`
and lists `/sys/class/power_supply` (a desktop without a battery simply
reports nothing registered). Nothing loads them at boot. PID 1 also installs
`uncaughtException`/`unhandledRejection` listeners: without them a stray
`Promise.reject()` at the prompt makes Bun exit, which is a kernel panic
(`Attempted to kill init!`).

`start()` launches the bundled Buninu userspace and its bunmsh (Bun Modern Shell) with
the current process environment preserved, while overriding `PATH` and `HOME`
for the userspace session.

### Optional client GPU acceleration (`cfg.gpu`)

To omit only the added GPU module requests and firmware when building:

```sh
bun index.js -b --real --no-gpu
```

The original simpledrm/fbcon/bunterm path, sound/network/storage modules, and
any dependencies they require are retained. The setting applies to fetch/build
and is forwarded into Docker. For direct shell scripts use
`env BUNINU_NO_GPU=1 REAL_MACHINE=1 LINUX_FLAVOR=lts ./build-uki.sh`.
Switching this option invalidates the module/firmware cache; omit the option
(and unset `BUNINU_NO_GPU`) to restore the default GPU packaging. Cached APK
downloads are retained but excluded from the image. This does not disable GPU
support already compiled into the selected kernel.


GPU drivers are packaged but are **not loaded by boot, `start()`, `cfg.all`, or
`cfgMod`**. The existing simpledrm/framebuffer and software-rendered bunterm path
stays the default. At the PID 1 REPL, before opening bunterm/fbdev, explicitly read:

```js
cfg.gpu
```

This is a one-shot PCI/virtio hardware probe, not a daemon. It matches available
drivers, loads their module dependencies, and lists `/dev/dri/renderD*` and
`/dev/fb*`. Individual driver failures are reported without stopping init. A
missing render node is not reported as successful acceleration: inspect kernel
firmware/driver messages; if probing is asynchronous, read `cfg.gpu` again later.
If a process already holds an fd or mmap of `/dev/fb*`, it refuses to load GPU
drivers. Exit that framebuffer client first; after GPU handoff, reopen it to
discover the new framebuffer, resolution and pixel format. `fb0` is not guaranteed.

The x86_64 LTS module set includes Intel `i915`/`xe`, AMD `amdgpu`/legacy `radeon`,
NVIDIA **Nouveau**, and VMware `vmwgfx`; both architectures request `virtio_gpu`.
Modules absent from a selected Alpine kernel are skipped with a build-time note.
The five pinned Alpine `linux-firmware-{i915,xe,amdgpu,radeon,nvidia}` packages are
included when PC GPU modules are present (about 151 MB of downloads). Firmware
symlinks and directory aliases are preserved, and the kernel reads their `.zst`
files directly. Firmware pins live in `scripts/gpu-firmware.json`; licenses and
WHENCE are under `LICENSES/linux-firmware/`. Rebuild existing images to include
the new modules and firmware; the build detects older fetch caches.

Render nodes are set to `root:0`, mode `0660`, for this system's root clients.
For non-root clients, set a numeric supplementary group before reading the getter:

```js
process.env.BUNINU_RENDER_GID = "107" // use the actual client render group ID
cfg.gpu
```

The client must run with that numeric group and, inside a chroot/proot, see the
real `/dev/dri` nodes and relevant `/sys`. Mesa, Vulkan loader/ICD and their
dependencies belong in the **client's** environment; this change does not install
them or accelerate CanvasKit/Land itself. A render node alone does not prove
hardware rendering: verify `vulkaninfo`/the browser's renderer and visible output.
QEMU additionally needs an accelerated host GPU backend (VirGL/Venus); a plain
2D virtio GPU is not 3D acceleration. This does not include NVIDIA's proprietary
driver, Android KGSL, or board-specific ARM GPU/DT/firmware enablement.

## Contents

- [Quick start](#quick-start)
  * [Steps](#steps)
    + [Build directly with bun x](#build-directly-with-bun-x)
    + [Or build from a source checkout](#or-build-from-a-source-checkout)
    + [Write the image to a USB drive](#write-the-image-to-a-usb-drive)
    + [Booting from the USB drive](#booting-from-the-usb-drive)
  * [Build and test with QEMU on macOS or Linux](#build-and-test-with-qemu-on-macos-or-linux)
    + [macOS](#macos)
    + [amd64 Linux](#amd64-linux)
    + [What differs on aarch64](#what-differs-on-aarch64)
    + [Testing on a Linux host in Docker](#testing-on-a-linux-host-in-docker)
- [Using Buninu Linux](#using-buninu-linux)
  * [Basic configuration](#basic-configuration)
  * [Using bunterm](#using-bunterm)
  * [Using Bun Modern Shell](#using-bun-modern-shell)
  * [Editor quick start](#editor-quick-start)
    + [jsmdcui](#jsmdcui)
  * [Multitasking modes](#multitasking-modes)
    + [Multiple virtual consoles with bunterm](#multiple-virtual-consoles-with-bunterm)
    + [Panes, terminals, and tabs with jsmdcui](#panes-terminals-and-tabs-with-jsmdcui)
      - [Pane and tab controls](#pane-and-tab-controls)
  * [Showing images](#showing-images)
  * [Clipboard](#clipboard)
  * [Playing YouTube with sound (experimental)](#playing-youtube-with-sound-experimental)
  * [Data and persistence](#data-and-persistence)
- [Commands inside /bin](#commands-inside-bin)
  * [Buninu Browser (early-stage, experimental)](#buninu-browser-early-stage-experimental)
  * [Buninu Land (early-stage, experimental)](#buninu-land-early-stage-experimental)
  * [Archive tools and other examples](#archive-tools-and-other-examples)
- [Optional chroot and native binaries](#optional-chroot-and-native-binaries)
  * [Debian and Chromium with casty](#debian-and-chromium-with-casty)
  * [Alpine minirootfs](#alpine-minirootfs)
  * [An existing root filesystem](#an-existing-root-filesystem)
- [Environment and dependencies](#environment-and-dependencies)
  * [Build environment](#build-environment)
  * [Buninu Linux (Section 2)](#buninu-linux-section-2)
  * [Hello world (Section 1)](#hello-world-section-1)
  * [Retired native bootstrap](#retired-native-bootstrap)
- [Old build (shell tools)](#old-build-shell-tools)
  * [Old build directly with bun x](#old-build-directly-with-bun-x)
  * [Old build from a source checkout](#old-build-from-a-source-checkout)
- [Implementation details](#implementation-details)
  * [1. Hello world](#1-hello-world)
  * [2. Buninu Linux: Bun as PID 1](#2-buninu-linux-bun-as-pid-1)
    + [Build flags](#build-flags)
    + [Build pipeline](#build-pipeline)
      - [Pipeline inputs and outputs](#pipeline-inputs-and-outputs)
    + [UKI layout](#uki-layout)
      - [UKI sections](#uki-sections)
    + [Disk layout](#disk-layout)
    + [Real-hardware boot details](#real-hardware-boot-details)
    + [QEMU development](#qemu-development)
      - [QEMU networking](#qemu-networking)
    + [Command implementation](#command-implementation)
    + [Bunterm image transport](#bunterm-image-transport)
    + [Reaching JavaScript with nothing mounted](#reaching-javascript-with-nothing-mounted)
    + [What init.js does](#what-initjs-does)
  * [Optional client GPU acceleration (`cfg.gpu`)](#optional-client-gpu-acceleration-cfggpu)
- [Authorship](#authorship)
- [License](#license)
  * [Bundled component licenses](#bundled-component-licenses)

## Authorship

Buninu Linux is written and maintained by Dr. John, the author of
[Buninu](https://github.com/jjtseng93/buninu), whose userspace it runs. The
kernel, the C library, the GCC runtime, the UEFI stub and Bun itself are the
work of their respective projects; [NOTICE.md](NOTICE.md) names each one with
the exact version, package and SHA-256 that ships here.

## License

Buninu Linux's own work — the build scripts, `hello/hello.c`, `init.js`, the
retired bootstrap, and the configuration and metadata files — is under the
MIT License; see [LICENSE](LICENSE). The Buninu userspace under
`initramfs/buninu/` is also MIT (`initramfs/buninu/LICENSE`) and carries its
own third-party notices, listed at the end of [NOTICE.md](NOTICE.md).

The repository also commits four third-party platform binaries per guest
architecture under `native/<arch>/lib/`, and the built image redistributes
several more. Each stays
under its own terms, with platform license texts in [`LICENSES/`](LICENSES/).

The build also fetches six SHA-256-pinned npm releases and redistributes
them under `/usr/lib/node_modules`: `buninu-browser`, `buninu-land`, `@drxiaozhi/casty`,
`flea-qml`, `@drxiaozhi/jspulse` and `@drxiaozhi/jspinyin`. Their license and notice files
remain inside their package directories. Exact download URLs and hashes are
in [`scripts/npm-packages.md`](scripts/npm-packages.md); versions, upstream
sources and installed notice/source locations are recorded in
[NOTICE.md](NOTICE.md#npm-applications-fetched-and-redistributed-in-the-image).
The project's MIT license does not replace those packages' licenses.
In particular, jspulse and the browser's bundled wasmpeg/FFmpeg code carry
LGPL obligations; retain their licenses and supplied source/rebuild material
when redistributing the image.

### Bundled component licenses

| Component | License | Where |
|---|---|---|
| musl (`ld-musl-x86_64.so.1`, `libc.musl-x86_64.so.1`, and the `aarch64` pair) | MIT | committed |
| GCC runtime (`libgcc_s.so.1`, `libstdc++.so.6`) | GPL-3.0-or-later with the GCC Runtime Library Exception | committed |
| Linux kernels and networking, storage, xHCI, USB and HID modules | GPL-2.0-only with the Linux syscall note | image only |
| systemd EFI stub | LGPL-2.1-or-later | image only |
| Bun | MIT, plus the licenses of what it statically links | image only |
| buninu-browser | MIT for its own code; bundled components have their own licenses | npm download → image |
| buninu-land | MIT for its own code; bundled components retain their own licenses and notices | npm download → image |
| wasmpeg / FFmpeg (`@wasmpeg/cpu` 1.0.1, bundled in buninu-browser) | LGPL-2.1-or-later, plus component notices; source archive and rebuild documentation retained | browser package → image |
| `@drxiaozhi/casty` | MIT | npm download → image |
| `flea-qml` | MIT, with bundled components also under terms including ISC, Apache-2.0 and CC0-1.0 | npm download → image |
| `@drxiaozhi/jspulse` | LGPL-2.1-or-later, plus component notices | npm download → image |
| `@drxiaozhi/jspinyin` | MIT; hanzipinyin material under the Unlicense | npm download → image |
| CanvasKit 0.41.1 (`initramfs/lib/canvaskit/`, Skia compiled to WebAssembly) | BSD-3-Clause (`LICENSES/BSD-3-Clause-Skia.txt`) | committed |
| xterm.js 6.0.0 headless core and unicode-graphemes addon (`initramfs/lib/xterm/`); box-drawing shape tables in `initramfs/lib/bunterm/glyphs.js` | MIT (`LICENSES/MIT-xterm.js.txt`) | committed |
| DejaVu Sans Mono (`initramfs/usr/share/fonts/DejaVuSansMono*.ttf`) | Bitstream Vera (`LICENSES/Bitstream-Vera.txt`) | committed |
| Noto Sans CJK, Noto Color Emoji (+ Flags), Noto Sans Symbols (`initramfs/usr/share/fonts/Noto*`) | SIL OFL 1.1 (`LICENSES/OFL-1.1.txt`) | committed |
| Roboto (`initramfs/usr/share/fonts/Roboto-Regular.ttf`) | Apache-2.0 (`LICENSES/Apache-2.0.txt`) | committed |

One component is worth naming here rather than leaving to be found: the two
GCC runtime libraries are **GPL-3.0 with the GCC Runtime Library Exception**
(as are the aarch64 `libgcc_s.so.1` / `libstdc++.so.6` that Buninu's
`apps/musl-la/` commits and the image carries along). That exception is what
lets them ship next to MIT-licensed code, so nothing here changes Buninu
Linux's own terms — but if your organisation screens for GPL, these are the
components it will find. [NOTICE.md](NOTICE.md) records the
exact Alpine build of every component, the pinned aports commit that is its
Corresponding Source, package SHA-256 sums and selected extracted-file
SHA-256 sums.

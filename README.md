# Filament Extruder 3D — Three.js Simulation

An interactive **3D printer / filament extruder** simulation built with **Three.js r128** featuring a realistic control cabinet, cooling system, multi-state machine, and detailed electrical components. Designed for an Egyptian client with Arabic UI labels.

## Stack

| Layer | Technology |
|-------|-----------|
| 3D Engine | Three.js r128 (via CDN, no import maps) |
| Server | Node.js (static, port `5173`) |
| Textures | Procedural canvas (no external images) |
| UI | RTL Arabic, plain CSS |

## Quick Start

```bash
node server.js
# → http://127.0.0.1:5173
```

## Scene Overview

The simulation shows a complete 3D printer / filament extruder inside a **hollow steel cabinet** (`-5.9, 2.25, 0`, interior ≈ 2.5×3.45×1.05). The cabinet has 5 walls (back/left/right/top/bottom) with an **open front** covered by a hinged door. Dark silver interior panels + backplate give an industrial look.

### Machine Components (visible outside)

- **Hopper** — funnel feeding raw material
- **Heating barrel** — 3 heater zones with red/orange glow when active
- **Screw / Auger** — rotating spiral inside the barrel
- **Cooling system** — water tank + pump + radiator fan assembly
- **Spool winder** — rotating spool with tension arm
- **Filament path** — animated tube from nozzle to spool
- **Smoke system** — 200 particle points, opacity driven by temperature
- **Ribbed motor** — the main drive motor with cooling fan

### Control Cabinet (inside the cabinet, visible when door opens)

- **VFD Schneider ATV12** — 0.95×1.0×0.20, cream body, heatsink fins, 7-segment "50.0" red display, navigation dial, ESC, Schneider logo, model/warning stickers, terminal cover, cable holes
- **MCB** — miniature circuit breaker, grey with switch
- **SSRs** — 4× FOTEK SSR-40 DA with heatsink, FOTEK canvas labels, LEDs, terminal washers
- **MAXGE SGC1-D0910W Contactor** — 0.60×0.90×0.20, white body, grey terminal zones, A1/A2 coil screws, 3 power terminals (top) + NO/T1/T2/T3 (bottom), blue moving actuator (animated), MAXGE gold logo, vertical model code, DIN rail clip, rating label, face rivets
- **Terminal blocks** — 10× blue/grey DIN rail blocks with screw terminals
- **Power Supply** — 24V DC PSU, yellow/grey with label
- **Wire harness** — CatmullRom curved wires (red/blue)

## Power States

| State | Displays | Water | Mechanical |
|-------|----------|-------|-----------|
| **Off** | Blank | Flat | Stopped |
| **On + Idle** | Ambient 24° | Ripples | Standby |
| **Running + Heating** | "HEATING..." | Ripples | Revving |
| **Running + Melting** | `screwSpeed/5` RPM | Active waves | Full rotation |

## Controls & Interactivity

| Control | Action |
|---------|--------|
| **Power switch** (🔴) | Toggle power on/off |
| **Door** (cabinet handle) | Open/close control cabinet door |
| **Emergency stop** (red mushroom) | Emergency stop — cuts power, flashing light |
| **Start/Stop** (PID face buttons) | Start/stop extrusion process |
| **Speed potentiometer** | 6 levels (0–5), controls auger/spool/motor/filament |
| **PID ▲/▼** | Adjust `screwSpeed` |
| **Double-click** (any component) | Camera zooms to hit point |
| **Drag** | Orbit camera (free rotation, no polar limit) |
| **Scroll** | Zoom (1.5–25) |
| **Reset Camera** button | Restore default view |

## Cabinet Lighting

- **Ambient**: 0.32 (low)
- **Key light**: 1.4 (directional, casts shadows)
- **Rim light**: 0.6 (backlight)
- **Cabinet light**: PointLight `(-5.7, 2.5, -0.3)`, intensity 0→1.0 when door opens, casts shadows

## Door

- Hinge at right edge `(1.3, 0, 0.565)`
- Panel 2.6×3.52 (fully covers opening)
- Open angle: `+PI × 0.62`
- Interior components mounted on cabinet (not door)

## Code Structure

| File | Purpose |
|------|---------|
| `index.html` | Entry point, UI layout (RTL Arabic) |
| `style.css` | Dark theme, control bar, topbar |
| `script.js` | **~2300 lines** — all Three.js scene code |
| `server.js` | Static file server (Node.js) |

## Interior Panel Component Layout

```
   Left Wall                  Right Wall
  ┌──────────────────────────────────────┐
  │                                      │
  │    [VFD Schneider ATV12]             │
  │                                      │
  │ [MCB]  [MAXGE Contactor]   [SSRs]    │
  │                          (FOTEK×4)  │
  │        [Terminal Blocks]             │
  │                           [PSU 24V] │
  │                                      │
  └──────────────────────────────────────┘
```

## Related

- **Three.js r128** — `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`
- **ES modules intentionally not used** — legacy script loading for broad compatibility
- All canvas textures are created procedurally — no external image assets

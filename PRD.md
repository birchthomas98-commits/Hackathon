# Asteroid Miner – PRD

Dec 1, 2026 · @Tom

## Overview

Asteroid Miner is a top-down space mining game that runs in the browser from a web link, with nothing to install. Players fly an endless asteroid field, mine resources, fight alien ships and visit space stations. The prototype is playable today; this PRD is for the wider team.

## Goals

- Prove the game runs smoothly in a browser from a link
- Make the core loop fun: fly, mine, collect, survive
- Build towards an economy where resources are sold for credits

## Core loop

1. Fly through the asteroid field and mine asteroids with the Pulse Cannon or Mining Laser
2. Collect the copper, gold and crystal they drop
3. Survive collisions and alien attacks with your shield and hull
4. Fly to a station and sell your resources for credits
5. Open your inventory to see your ship, weapons, shield generator and thrusters

## Status

| Area | State | What the player gets |
| --- | --- | --- |
| World and flight | Built | Endless asteroid field, boat-like turning, forward and reverse thrust, collisions with momentum |
| Weapons | Built | Pulse Cannon (key 1) with alternating wing bolts; Mining Laser (key 2), better against asteroids |
| Mining | Built | Asteroids lose health, then break into dust and fragments; copper, gold and crystal drift to the ship |
| Survival | Built | Shield absorbs damage first and recharges, then hull; explosion, game over and respawn |
| Enemies | Built | Alien ships wander, spot you, circle and fire; they can be destroyed |
| Space stations | Built | Six designs as scenery with flashing lights and clear space around them; a Sell resources button appears when you fly close |
| HUD | Built | Shield bubbles over hull hearts, credits and resources panel, Open button, weapon slots |
| Audio | Built | Twelve sounds covering weapons, mining, impacts, explosions, thrusters and UI clicks |
| Selling and credits | Planned | Sell resources to stations for credits in a trade panel; credits show as 0 and the button does nothing yet |
| Inventory | Planned | The Open button shows ship, weapons, shield generator and thrusters |

## Technical approach

Plain HTML and JavaScript on one canvas, with no framework or build step, so it can be hosted as static files. The world is generated in chunks from a seed, so it is endless without storing anything. Art is pixel-art SVG and PNG; sounds are WAV. Each feature is tested in headless Chrome.

## Next steps and open questions

- Build the trade panel and credits, then the inventory
- What should credits buy: upgrades, repairs, new weapons?
- Where will it be hosted, and does it need saved progress?
- Should it work on phones and tablets?
- Still to add: station ping and sale sounds, music, touch controls
- Remove the temporary H damage test key before release

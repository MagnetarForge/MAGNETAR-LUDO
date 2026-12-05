# MAGNETAR LUDO — Premium Orb Edition

An early browser-based prototype exploring a modern, dark Ludo interface with glossy circular orb tokens.

## Run locally

No build tools or dependencies are required.

1. Download or clone this repository.
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox, or Safari).
3. Choose 2, 3, or 4 players.
4. Select **New game**, then roll the dice.

## Current prototype features

- Responsive dark interface concept
- Four classic player colours
- Glossy circular orb-style token visuals
- Dice roll interaction
- Basic turn switching
- Six-to-enter demonstration
- Consecutive-six handling demonstration
- Basic token movement demonstration

## Development status

**Prototype only — not a finished or fully rules-compliant Ludo game.**

The current board route and movement are simplified. The following work remains before this can be considered a complete game:

- Correct, fully validated Ludo board path and home lanes
- Safe-square and exact-finish rules
- Complete capture rules
- The custom double-token blockade and pair-capture mechanics
- Correct legal-move highlighting and turn handling
- Accessibility, responsive-device testing, and gameplay QA
- Visual refinement and interaction polish

The current prototype should be treated as a UX/UI direction and interaction demo, not as a production game.

## Planned custom mechanics

The intended MAGNETAR LUDO design includes two same-colour tokens sharing a square as a vertically arranged pair. The pair acts as a blockade, with custom rules for passing and capturing. These rules are not fully implemented in this repository yet.

## Project structure

```text
MAGNETAR-LUDO/
├── index.html
├── styles.css
├── app.js
├── README.md
├── LICENSE
└── .gitignore
```

## License

See [LICENSE](LICENSE).

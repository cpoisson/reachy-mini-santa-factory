# Santa's Toy Factory

Reachy Mini is the cheerful foreman of Santa's robotic toy factory. On a large screen next to him,
children aged 4 to 10 visit the factory in a 3D snowy decor: they sort the mail, run the present
machine, wrap, load the sleigh and fly off to deliver the presents. Micro Duck, his clumsy
apprentice, gets in the way.

Work in progress for Christmas 2026. The game is a sibling of
[Doctor Zinzibus's Potion Lab](https://github.com/cpoisson/reachy-mini-potion-lab) and keeps its
structure: see [docs/specs/contract.md](docs/specs/contract.md).

## Run it from this repository

Node 22 or later, no dependencies to install.

```sh
npm run start:mock   # no robot: the page plays the voices
npm start            # Reachy speaks through the conversation app running on the robot
npm test
```

## Licence

MIT for the code. three.js (MIT) is vendored in `web/vendor/`. The 3D models in `web/assets/` have
their own licences, listed in `web/assets/README.md`. Not affiliated with Pollen Robotics or Hugging Face.

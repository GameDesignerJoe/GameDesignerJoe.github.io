# Doomsday playtest bots

Runs the game's simulation with five kinds of player and reports how often the whole family makes it back up alive.

```
node doomsday/playtest/playtest.js                      # current game, Gus + Dave & Rosa
node doomsday/playtest/playtest.js --hh family          # another household
node doomsday/playtest/playtest.js old.html new.html    # compare versions
node doomsday/playtest/playtest.js --n 30 --seeds 30    # 30 players x 30 runs each
```

Players: casual (buys what looks good), expert (reads every tip, plays safe), helper (strong build, says yes to everyone), hardcore (takes everyone in), learner (starts casual, fixes whatever killed them). The "expert on less money" line shows survival on 40-100% of the budget.

Balance knobs live in `TUNE` near the top of the game script. Target: a strong build survives 50-65% of runs.

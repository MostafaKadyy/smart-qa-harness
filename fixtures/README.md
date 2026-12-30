# Fixture recipes

A recipe says how to build one kind of test data through the gate, so no card has to rediscover it. One file per kind:
`account.md`, `order.md`. Rules: [fixtures](../qa/shared/backend.md#fixtures).

## Shape of a recipe

```
# <name>
Builds: <what, in which state>
Needs: <actors and their state, other recipes>
Claims: <type and mode of each>
Seen working: <date, card>

## Steps
1. <METHOD /path> as <actor> · body: fixtures/<name>.json · keep: <field to capture>
2. …

## Read back
<the read, as the actor who will use it, and what must be true>

## Branches
<other states this recipe can stop at>

## Clean up
<how to remove it, or "kept: <why>">
```

- Body files sit beside the recipe, with synthetic values only and no token, password or code.
- Write a step only after it worked once through the gate. Never guess a route.
- Mark every step that moves money or changes a shared outcome: it is sent once, then read back.

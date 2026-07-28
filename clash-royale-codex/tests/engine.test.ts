import { describe, expect, it } from "vitest";
import { CARDS } from "../app/game/cards";
import { canDeploy, createGame, deploy, step } from "../app/game/engine";

describe("Crownfall simulation", () => {
  it("starts with a cycling four-card hand and five elixir", () => {
    const game = createGame();
    expect(game.elixir.player).toBe(5);
    const played = game.decks.player[0];
    expect(deploy(game, "player", played, { x: 280, y: 1100 })).toBe(true);
    expect(game.decks.player.at(-1)).toBe(played);
    expect(game.decks.player.slice(0, 4)).not.toContain(played);
  });

  it("enforces troop territory while allowing arena-wide spells", () => {
    const game = createGame();
    expect(canDeploy(game, CARDS.vanguard, "player", { x: 300, y: 500 })).toBe(false);
    expect(canDeploy(game, CARDS.vanguard, "player", { x: 300, y: 1000 })).toBe(true);
    expect(canDeploy(game, CARDS.fireball, "player", { x: 300, y: 300 })).toBe(true);
  });

  it("regenerates elixir and doubles the final-minute rate", () => {
    const normal = createGame();
    normal.elixir.player = 0;
    step(normal, 1);
    const normalGain = normal.elixir.player;
    const double = createGame();
    double.elixir.player = 0;
    double.time = 59;
    step(double, 1);
    expect(double.elixir.player).toBeGreaterThan(normalGain * 1.9);
  });

  it("freezes simulation while paused", () => {
    const game = createGame();
    game.paused = true;
    const before = game.time;
    step(game, 2);
    expect(game.time).toBe(before);
    expect(game.elixir.player).toBe(5);
  });

  it("enters sudden death on a tied regulation clock", () => {
    const game = createGame();
    game.time = 0.01;
    step(game, 0.02);
    expect(game.phase).toBe("overtime");
    expect(game.time).toBe(60);
  });

  it("uses remaining tower health after tied overtime", () => {
    const game = createGame();
    game.phase = "overtime";
    game.time = 0.01;
    game.towers.find(t => t.id === "e-left")!.hp -= 100;
    step(game, 0.02);
    expect(game.phase).toBe("ended");
    expect(game.winner).toBe("player");
  });

  it("never allows a deployment without sufficient elixir", () => {
    const game = createGame();
    game.elixir.player = 0;
    expect(deploy(game, "player", game.decks.player[0], { x: 500, y: 1100 })).toBe(false);
    expect(game.units).toHaveLength(0);
  });
});

import type { Database } from "./database.types";

type Tables = Database["public"]["Tables"];

export type GameRow = Omit<Tables["games"]["Row"], "cat" | "color"> & {
  cat: "ARCADE" | "PUZZLE" | "SHOOTER";
  color: "cyan" | "magenta" | "yellow" | "green";
};

export type ScoreRow = Tables["scores"]["Row"];

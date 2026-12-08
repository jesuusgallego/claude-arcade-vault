-- SPEC 09: SNAKE, cuarto juego real del Vault.

insert into public.games (id, title, short, long, cat, cover, color)
values (
  'snake', 'SNAKE', 'Come, crece y no te muerdas.',
  'Una serpiente de neón en una rejilla de 32×24. Cada fruta te alarga un segmento y vale 10 puntos por nivel. Cada cinco frutas subes de nivel: la serpiente acelera y aparecen nuevos bloques en el tablero. Chocar con la pared, con un bloque o con tu propia cola termina la partida.',
  'ARCADE', 'cover-snake', 'green'
);

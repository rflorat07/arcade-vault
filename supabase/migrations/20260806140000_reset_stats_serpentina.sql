-- Resetea los stats mock de la fila serpentina ya sembrada por
-- 20260805000000_games_and_scores.sql. No inserta fila nueva.
update games set best = 0, plays = '0' where id = 'serpentina';

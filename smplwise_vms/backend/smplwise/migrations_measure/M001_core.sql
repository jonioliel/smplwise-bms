-- measure.db M001 (METER-CONTROL-SERVER-2780): the history of what the meters measure - power, voltage, current, power factor. Its own file,
-- gate and migration series: energy.db, from which the bills are computed, is not touched. Only services/meter_history.py opens it.
-- Instants are UTC epoch seconds. Whole numbers: power in W, voltage in tenths of a volt, current in hundredths of an ampere, the power
-- factor in thousandths and by its size. NULL = not measured or not read; it is never a 0.
-- Columns: p power, u voltage, i current, f power factor; no number = the whole meter, 1 2 3 = a phase, 12 23 31 = between phases,
-- i_n = the neutral.

-- text meter id (main DB energy_meters.id) -> small integer
CREATE TABLE meter_map (
  meter_id  INTEGER PRIMARY KEY,
  ext_id    TEXT NOT NULL UNIQUE
);

-- one row for each reading of a meter, at the time the meter was read. The time stands first in the key: the readings of a whole building
-- arrive together and are written to one place in the file (10 MB of writes a day for 107 meters; 211 MB with the meter first).
CREATE TABLE detail (
  ts INTEGER NOT NULL, m INTEGER NOT NULL,
  p INTEGER, p1 INTEGER, p2 INTEGER, p3 INTEGER,
  u INTEGER, u1 INTEGER, u2 INTEGER, u3 INTEGER, u12 INTEGER, u23 INTEGER, u31 INTEGER,
  i INTEGER, i1 INTEGER, i2 INTEGER, i3 INTEGER, i_n INTEGER,
  f INTEGER, f1 INTEGER, f2 INTEGER, f3 INTEGER,
  PRIMARY KEY (ts, m)
) WITHOUT ROWID;

-- the least, the mean and the greatest of every whole hour (h = the epoch hour), n = the readings in it
CREATE TABLE hours (
  m INTEGER NOT NULL, h INTEGER NOT NULL, n INTEGER NOT NULL,
  p_lo INTEGER, p_av INTEGER, p_hi INTEGER, p1_lo INTEGER, p1_av INTEGER, p1_hi INTEGER, p2_lo INTEGER, p2_av INTEGER, p2_hi INTEGER,
  p3_lo INTEGER, p3_av INTEGER, p3_hi INTEGER,
  u_lo INTEGER, u_av INTEGER, u_hi INTEGER, u1_lo INTEGER, u1_av INTEGER, u1_hi INTEGER, u2_lo INTEGER, u2_av INTEGER, u2_hi INTEGER,
  u3_lo INTEGER, u3_av INTEGER, u3_hi INTEGER, u12_lo INTEGER, u12_av INTEGER, u12_hi INTEGER, u23_lo INTEGER, u23_av INTEGER, u23_hi INTEGER,
  u31_lo INTEGER, u31_av INTEGER, u31_hi INTEGER,
  i_lo INTEGER, i_av INTEGER, i_hi INTEGER, i1_lo INTEGER, i1_av INTEGER, i1_hi INTEGER, i2_lo INTEGER, i2_av INTEGER, i2_hi INTEGER,
  i3_lo INTEGER, i3_av INTEGER, i3_hi INTEGER, i_n_lo INTEGER, i_n_av INTEGER, i_n_hi INTEGER,
  f_lo INTEGER, f_av INTEGER, f_hi INTEGER, f1_lo INTEGER, f1_av INTEGER, f1_hi INTEGER, f2_lo INTEGER, f2_av INTEGER, f2_hi INTEGER,
  f3_lo INTEGER, f3_av INTEGER, f3_hi INTEGER,
  PRIMARY KEY (m, h)
) WITHOUT ROWID;

-- hours_done: the first epoch hour that was not summed up yet
CREATE TABLE meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL) WITHOUT ROWID;

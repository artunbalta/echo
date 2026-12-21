"""The identification helpers of run_fingerprint.py, held to what they promise on small planted cases."""
import deeds  # noqa: F401

import numpy as np

from run_fingerprint import curve, drawn, exact, hits, n50, perm_p, sim_corr, tail_curve, true_part


def test_a_tie_is_a_miss_and_the_diagonal_is_the_own_person():
    s = np.array([[0.9, 0.1, 0.2], [0.5, 0.5, 0.1], [0.0, 0.3, 0.8]])
    assert hits(s).tolist() == [True, False, True]


def test_similarity_is_the_pearson_correlation_of_profiles():
    rng = np.random.default_rng(0)
    y, x = rng.normal(size=(4, 9)), rng.normal(size=(5, 9))
    s = sim_corr(y, x)
    assert np.allclose(s[2, 3], np.corrcoef(y[2], x[3])[0, 1])


def test_the_exact_curve_is_what_the_random_galleries_estimate():
    rng = np.random.default_rng(1)
    t = rng.normal(size=(60, 20))
    s = sim_corr(t + rng.normal(size=t.shape), t + rng.normal(size=t.shape))
    drawn_ = curve(s, rng, draws=400)
    ex = exact(s)
    for n in (2, 5, 10, 25, 50):
        assert abs(drawn_[n] - ex[n]) < 0.02, (n, drawn_[n], ex[n])
    assert ex[150] == hits(s).mean()


def test_copies_of_the_own_person_are_not_rivals_in_a_drawn_gallery():
    s = np.array([[0.9, 0.1], [0.2, 0.8]])
    assert drawn(s, np.array([0, 0, 1])) == 1.0


def test_people_who_are_strangers_are_not_told_apart():
    rng = np.random.default_rng(2)
    s = sim_corr(rng.normal(size=(80, 30)), rng.normal(size=(80, 30)))
    assert perm_p(s, rng, 200) > 0.05


def test_the_true_part_never_exceeds_the_whole():
    rng = np.random.default_rng(3)
    a = rng.normal(size=(200, 8))
    sigma = np.corrcoef(a, rowvar=False)
    c, _ = true_part(sigma, sigma * 1.3 + rng.normal(scale=0.05, size=(8, 8)))
    assert np.linalg.eigvalsh(c).min() > -1e-9
    assert np.linalg.eigvalsh(sigma - c).min() > -1e-9


def test_the_tail_curve_falls_with_the_gallery_and_crosses_half_once():
    rng = np.random.default_rng(4)
    own = np.clip(rng.normal(0.6, 0.1, 100), -0.99, 0.99)
    rivals = np.clip(rng.normal(0, 0.15, (100, 500)), -0.99, 0.99)
    a = [tail_curve(own, rivals, n) for n in (2, 100, 10_000, 1e6)]
    assert all(x >= y for x, y in zip(a, a[1:]))
    m = n50(lambda n: tail_curve(own, rivals, n))
    assert abs(tail_curve(own, rivals, m) - 0.5) < 0.01

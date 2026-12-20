# The mathematics of the point

For a careful reader: somebody who knows a little statistics or machine learning and wants to check. It was worked out from the code in `packages/brain` and from the owner's instruction, not from the comments in the code; where they disagreed, the last section says so.

Every claim carries a mark.

- **PROVED.** The proof is here, or it is one line and the line is here.
- **MEASURED** (`name`). A number found by `packages/brain/scripts/math/name.ts`; what it found is in `measured.json` beside it, with what it was measured on. Everybody in it is invented. Nobody real has played. Such a number says how the mathematics behaves and nothing about people. `study` is `packages/brain/scripts/study.ts`, the rehearsal of the test on ten friends with sixty invented walkers; what it found is in `docs/paper/numbers.json`. How to measure again is said at the end (16).
- **NOT SHOWN.** Hoped for, needed or likely, and neither proved nor measured.

**What was measured, in short** (all of it on invented walkers; the sections named say how).

- Sixty walkers played twelve minutes on one day and twelve on another. Of ten second days, 8.0 on average are given to whoever played them; luck gives one (9). Their own point foretold the second day better than people in general for 54 of the 60 (9).
- **The endless half added nothing on these walkers: 8.0 of ten with it, 8.1 without (2). Only real people can show whether it does.** What does the work here is the half that was learned from others (14).
- Of two echoes, their own moves more like a walker's next day 65 times in 100. Luck gives 50, and the walker's own first day 81 (10).

`packages/brain/tests/math.test.ts` holds what must never break without a sound. The number before a test is the number of the section it belongs to.

## 0. Symbols

| | |
|---|---|
| x | what a body senses in one tick of 0.1 s: itself now and up to 3.2 s ago, the place, at most 24 things around it. 508 numbers |
| z = φ(x) | what the shared network makes of it: d = 64 numbers, each brought to mean 0 and spread 1 over everybody it was trained on |
| y | an answer to one of the questions: where the body is in a second (33), whether it jumps, how the eye turns (45), which thing it looks at, which act begins now, where they are headed, and four about people |
| g(x, y) | the score the shared network gives y: people in general. Frozen while somebody plays |
| m = 218 | how many leanings there are (`OUT`) |
| δ_y(x) ∈ R^m | the row of y: which leanings, added up, are its own (section 1) |
| v(z) ∈ R^m | how one person leans at z |
| F | the person: F(z, δ) = ⟨v(z), δ⟩ |
| b, h(z), D(z)c | the three parts of v: the same everywhere; without a last dimension; along the ways people differ (section 14) |
| k(z, z') | exp(−‖z − z'‖² / 2ℓ²), ℓ² = 40 |
| H | the space of functions F lives in, with its measure of length ‖·‖ |
| z_j, α_j, n | the moments held, how far each pushed, how many: at most 512 |
| p_y | the chance the guess gives y; P_y the true one |
| w_y, c, p̃ | the weight of an answer, the class that is "as it was", the guess with the weights in it (section 4) |
| ε ∈ R^m | the surprise, along the leanings (section 3) |
| η | how far one surprise moves the point |
| κ | how near a new moment is to the nearest one held: k(z, z_j) |
| osc(a) | the largest of some numbers less the smallest |

`c` is also the place in section 14, as in the code; the two never meet. All logarithms are natural except where a number is in bits.

## 1. One person is one function in one space

**The model.** For every moment and every answer,

```
score(x, y) = g(x, y) + F(φ(x), δ_y(x))          F(z, δ) = ⟨ b + h(z) + D(z)c , δ ⟩
```

Scores become chances question by question: a softmax, for the jump one coin, and for acts a marked point process: act k begins at the rate λ_k = e^score, so in a tick Δ = 0.1 s nothing begins with the chance e^(−ΔΛ), Λ = Σλ_k, and act k with (1 − e^(−ΔΛ)) λ_k/Λ.

**The rows.** A class of the body or the eye has its own leaning: δ is a unit vector. Things are never the same twice, so a thing has none of its own: its row is what it is described by (14 kinds of kind, eight plain facts such as how near it is, eight numbers that stand for its name), placed where the question keeps its leanings. An act's row is a common 1 and 32 numbers that describe the act. So one person leans towards *what* things are. Two things that are described alike are leant to alike, and that is the price of knowing anything about a thing never seen before.

**The space.** Take the kernel on pairs (moment, row)

```
K((z, δ), (z', δ')) = δᵀ [ v_b I  +  v k(z, z') I  +  D(z) S D(z')ᵀ ] δ'
```

with v how far people lie apart in what no way foretells (`look.free`, 0.02 a leaning), v_b = v · every/slow, and S how far apart they lie along the ways (section 14; on any one day S + E stands in its place). It is a sum of three kernels: each is of the form ⟨Ψ(z, δ), Ψ(z', δ')⟩, so each is one, and so is the sum.

> **1.1 PROVED.** What the code holds is one element of the one Hilbert space H of K, and its length is
> ‖F‖² = |b|²/v_b + (1/v) Σ_ij k(z_i, z_j) ⟨α_i, α_j⟩ + cᵀS⁻¹c.

*Proof.* The space of v·k(z,z')⟨δ,δ'⟩ is the functions (z, δ) ↦ ⟨h(z), δ⟩ with every coordinate of h in the space of the Gaussian kernel: its features are k(z,·) ⊗ δ. The held sum h = Σ_j α_j k(z_j, ·) is a finite sum of them, with the length above. The space of v_b⟨δ,δ'⟩ is the functions ⟨b, δ⟩, and that of the third kernel is the functions ⟨D(z)c, δ⟩ with the smallest cᵀS⁻¹c that gives the function. The space of a sum of kernels is the sum of the spaces, with ‖F‖² the least of ‖F₁‖² + ‖F₂‖² + ‖F₃‖² over all ways to split F: adding up is one-to-one on the triples at right angles to those that add up to nothing, and (K₁(p, ·), K₂(p, ·), K₃(p, ·)) is one of these and gives F(p) as an inner product. It remains that there is only one way to split it.

A function in the Gaussian space dies out far away: it is a uniform limit of finite sums of bumps, each of which does (|f(z)| ≤ ‖f‖, so limits in length are uniform limits). Suppose b + D(·)c does too. Write D(z)c = Σ_i M_i (Vc)_i tanh(q_i·z + β_i) + M₀c. Walk off in a direction u with no q_i·u = 0: the limit is b + M₀c + Σ_i M_i (Vc)_i sign(q_i·u), and it has to be 0 for every such u. Crossing the plane q_i·u = 0 alone changes it by 2M_i(Vc)_i, so each of these is 0 (no two of the q_i are parallel), and then b + M₀c is 0 as well. So the part that does not die out and the part that does can be told apart from the function alone, and h is unique. ∎

(b and M₀c are both the same everywhere, and only their sum shows. The code holds them apart, and `size()` leaves b out.)

So "a person is one point" is meant literally: F is one element of H, people in general are the element 0, and the distance between two people is ‖F − F'‖. Three things to keep in mind:

- The point is held as two: `slow`, which is who they are, and `fast`, which is today and is gone when they leave. Both are elements of H, and what guesses is their sum.
- Only ‖·‖ has any meaning. A single α_ji has none: it is the push of one moment on one leaning, and the same function can be written with other moments.
- Softmaxes cannot see a number added to all answers at once (3.2), so F is only known up to those.

*Held by a test:* every chance the code gives, over 2,000 of them, is worked out again in double precision from this formula and agrees to 2·10⁻³ (the code leaves out moments with k < 10⁻⁴).

## 2. What "infinite" may say

> **2.1 PROVED.** The space has no last dimension. However many different moments z₁ … z_n there are, the functions k(z_j, ·) are linearly independent.

*Proof.* A Gaussian kernel's table of distinct points is strictly positive: aᵀKa = ∫ |Σ_j a_j e^{iω·z_j}|² dN(ω), and the sum inside is zero almost everywhere only if every a_j is. ∎

> **2.2 PROVED.** Nobody is confined. Whatever way of leaning over the moments a person has, as long as it changes without jumps, there is a point as near to it as one likes.

*Proof.* k(z, z') = e^{−|z|²/2ℓ²} e^{−|z'|²/2ℓ²} Σ_n ⟨z, z'⟩ⁿ/(ℓ²ⁿ n!), so the space holds e^{−|z|²/2ℓ²} times every polynomial. The network's moments lie in a bounded box. There the polynomials come as near as one likes to any continuous function (Weierstrass), and multiplying by a continuous function that is never zero does not change that. ∎

This is what the Gaussian half is for. Without it, everybody would lie in the 4 × 48 directions of section 14, and somebody who differs in another way could never be found.

> **2.3 PROVED.** What has been *learned* is finite. After any amount of play each half of the point is a sum of at most 512 functions with 218 numbers each, and 218, and 192 numbers more.

So the sentences.

| | |
|---|---|
| True | "There is no list of traits. A person is one place in a space that has no last dimension, and the point has gone only the ways something was seen." The owner's own short form, *the space is endless, the evidence is not*, is exactly right. |
| True, and worked out while they play | "There is evidence in about 36 directions so far" (section 7; that is what it says after twelve minutes). |
| False | "It knows you in infinitely many dimensions." "It has infinitely many numbers about you." Nobody could: an hour of play is 36,000 ticks. |
| False | "The infinite dimension is why it works." |

On the last one: **MEASURED** (`study`). Sixty walkers, one day to learn from, and the next asked of the point as that day left it:

| the point has | of ten, known again | gain at changes, people of 60 | bits a change |
|---|---|---|---|
| all of it | 8.0 | 54 | 0.032 |
| only the ways people differ (section 14) | 8.1 | 55 | 0.032 |
| only the half without a last dimension, at its own best rate | 6.3 | 44 | 0.008 |
| one leaning, the same at every moment, at its own best rate | 5.8 | 46 | 0.007 |

So on these walkers the learned half does all the work, and the endless one adds nothing to it. What the endless space buys is 2.2, and forgetting that stays local (5.1). Whether real people leave the ways these walkers differ in, so that it is needed, only they can show.

## 3. Each step is one step downhill

Let L(F) be the loss of one moment once its answer is known, and e_i = −∂L/∂score_i.

> **3.1 PROVED.** ε = Σ_i e_i δ_i is what the code calls the surprise, and moving v by η ε k(z, ·) (and b by η_b ε) is one step of gradient descent on L in H.

*Proof.* Score_i = g + F(z, δ_i) and F(z, δ_i) = ⟨F, K((z, δ_i), ·)⟩, so ∇L = −Σ_i e_i K((z, δ_i), ·), which is −ε put through the bracket of K. ∎

The losses and their slopes, from the code:

| Question | L | e_i |
|---|---|---|
| softmax (body, eye, thing looked at) | −w_y log p̃_y | w_y (1[i = y] − p̃_i) |
| jump | −log p or −log(1 − p) | y − p |
| goal, people | −log p_y | 1[i = y] − p_i |
| no act began | ΔΛ | −Δλ_k |
| act a began | −log(1 − e^(−ΔΛ)) − log(λ_a/Λ) | 1[k = a] − λ_k/Λ + Δλ_k/(e^{ΔΛ} − 1) |

*Held by a test:* for each question, at moments of invented walkers and with random answers, every one of the 218 slopes is compared with the difference quotient of the loss written from this table: more than 5,000 comparisons, to 2·10⁻⁵.

> **3.2 PROVED.** Over the answers of one softmax the slopes add up to nothing: Σ_i w_y(1[i = y] − p̃_i) = 0. The direction "a little more of everything" is never moved, because nothing can be seen along it.

Four things the code does that the sentence "gradient descent" hides, all harmless and all now said in `point.ts`: the slope is taken at the newest point, while the *score* uses the guess made before the answer came; the two halves fade, which is the step of a term (ρ/2)‖F‖² (as in NORMA, Kivinen, Smola and Williamson 2004); each question has a rate of its own, which is one rate in a space where that question is measured by another unit; and a rate above e³ a second is cut off while its slope is let through, so that it can come back down.

"No surprise, no movement" is true of ε = 0 and only of it. A moment that was guessed at 97 % and came true still moves the point, by 0.03.

## 4. Changes count more, and the chances stay true

Nearly every tick is the last one again. The owner's instruction (7.2, 8.1, 8.3) gives a tick in which nothing changed the weight 0.6 and pushes by e = w_y(1[y] − p).

> **4.1 PROVED.** Done that way the point comes to rest at the wrong chances: p_y ∝ w_y P_y. The odds of a change come out 1/0.6 times too high, and its chance 1/(1 − 0.4 P_c) times, c being "as it was".

*Proof.* The expected push on answer i is w_i P_i − p_i Σ_y w_y P_y, which is zero only there. ∎ Where nothing changes 97 times in 100, the point would say 4.9 % for a change whose chance is 3 %.

The code puts the weights into the guess as well:

```
p̃_i = w_i p_i / Σ_j w_j p_j          e = w_y (1[y] − p̃)
```

> **4.2 PROVED.** Then the expected push is zero exactly where p = P, and nowhere else.

*Proof.* It is w_i P_i − p̃_i Σ_y w_y P_y, zero iff p̃_i ∝ w_i P_i, that is iff p_i ∝ P_i; both add up to 1. ∎ It is also the slope of a proper loss, −w_y log p̃_y: up to a number that does not depend on p this is the conditional likelihood rule of Diks, Panchenko and van Dijk (2011), as Lerch and others (2017, eq. 2.11) write it, and the plain rule is the improper one they warn of.

`train.py` does the same (`told`): it adds log 0.6 to the score of "as it was" and weighs the row, so the shared network has the same resting place. Rows that were left out of the training set are made up for by weighing the kept ones by one over their chance of being kept, which leaves the sum right on average.

**What the weight still does, then.** Nearly nothing:

> **4.3 PROVED.** The surprise is the sum of two: whether something changed, and which change it was if one did. With the weights done rightly, e = ρ · (whether) + (which), with ρ = 0.6/(1 − 0.4 p_c).

*Proof.* Let q = 1 − p_c and N = 1 − 0.4 p_c. "Whether" is the slope of the coin {changed, not}: (1[changed] − q) times −1 for c and p_i/q for the others. "Which" is 1[i = y] − p_i/q after a change and 0 otherwise. For a change and i ≠ c: ρ p_c p_i/q + 1[i = y] − p_i/q = 1[i = y] − p_i (N − 0.6 p_c)/(qN) = 1[i = y] − p_i/N, since N − 0.6 p_c = q. The other three cases go the same way. ∎

At p_c = 0.97, ρ is 0.98; at 0.9, 0.94; at 0.5, 0.75. So where nothing much ever changes, which is where the instruction wanted it, the weight changes 2 % of one of the two parts. That is not a mistake in the code. It is what the wish comes to when the chances have to stay true.

**The wish can be had another way.** Both parts are nothing on average at p = P, each by itself. So "which" may count any number of times as much and the resting place does not move: e = ρ(whether) + τ(which). **MEASURED** (`change`, 12 walkers, the second day asked of the point as the first day left it): counted once, as it is, the body is foretold 0.0146 bits a moment better than by people in general and the eye 0.0282; with "which" counted twice 0.0138 and 0.0205; three times 0.0126 and 0.0143. So it can be had, and it should not be: what is counted twice is believed twice.

## 5. What it costs to hold a person in 512 moments

**Merging.** A new moment nearer than 0.8 to one that is held adds κ times its push to that one.

> **5.1 PROVED.** One merge loses η|ε|√(1 − κ²) in length, exactly, and no single held moment could lose less. At the moment held it loses nothing; at any other moment z' a leaning is off by at most η|ε_i| √(1 − κ²) √(1 − k(z_j, z')²).

*Proof.* With the kernel's own unit, k(z_j, ·) has length 1 and ⟨k(z, ·), k(z_j, ·)⟩ = κ. So κ k(z_j, ·) is the foot of the perpendicular and what is left, R, has length √(1 − κ²). R ⊥ k(z_j, ·), so R(z') = ⟨R, k(z', ·) − k(z', z_j) k(z_j, ·)⟩, and Cauchy and Schwarz give the rest. ∎

Over a session the losses add up to at most their sum (triangle), and in practice to much less, because surprises point every way. There is a better way to see it:

> **5.2 PROVED.** A merged push is the exact slope of the loss with respect to α_j. So with the moments held fixed, the code is plain stochastic gradient descent on the model h = Σ_j α_j k(z_j, ·), in which each tick moves the one nearest α. It rests where the surprises of the ticks that went to j, each weighted by its κ, add up to nothing, for every j.

*Proof.* ∂h(z)/∂α_j = κ. ∎ So merging is not noise that piles up: each held moment is put right by what it saw itself.

**A full room.** At 0.8 and 512 the room is full after some ten minutes in the village. Then a new kind of moment comes, and somebody gives way:

> **5.3 PROVED.** If moment j leaves and leaves its share with its nearest neighbour, at nearness κ_j, then |α_j|√(1 − κ_j²) is lost; if it leaves with nothing, |α_j|. The newcomer loses η|ε|√(1 − κ²) if it goes to its own nearest instead. The code now takes the least of all of these.

Until 20 December 2026 whoever held least left, with nothing. The newest always held least. So from the ninth minute on, a new kind of moment was remembered for a fifth of a second, and a person who tried something new after ten minutes was not learned in it. **MEASURED** (`room --what rule`, 8 walkers, the second day asked of the point as the first day left it): beside the learned half it makes no difference on these walkers. The body is foretold 0.0219 bits a moment better than by people in general with the rule as it is, 0.0218 with the old one, 0.0219 if a newcomer always goes to its nearest; and a room of 128 does as well as one of 512. So the old rule was wrong, and here it cost nothing. The wider merge (0.6, 0.4) is nothing but a smaller step, by κ² on average: **MEASURED** (`room --what width`): the body is foretold 0.0219 and 0.0218 bits a moment better where it is 0.0219 at 0.8, the eye 0.0448 and 0.0445 where it is 0.0452. Twice the rate changes as little. And projecting every push on *all* the moments held, which loses least, is worth nothing here: 0.0254 for the body where it is 0.0253, 0.0264 for the eye where it is 0.0266 (`room --what all`, 6 walkers).

**What an error in the leanings does to the guess.** Let the scores of one question be off by a₁ … a_n.

> **5.4 PROVED.** |log p'_y − log p_y| ≤ osc(a); KL(p ‖ p') ≤ osc(a)²/8; and the two differ by at most tanh(osc(a)/4) in total variation.

*Proof.* p'_y/p_y = e^{a_y}/E_p e^a lies between e^{a_y − max a} and e^{a_y − min a}. KL = log E_p e^{a − E_p a}, at most osc²/8 by Hoeffding's lemma. With the ratio L = p'/p between e^{−r} and e^{s}, r + s = osc, E_p(L − 1)₊ is largest for two values, (e^s − 1)(1 − e^{−r})/(e^s − e^{−r}), and that is largest at r = s, where it is tanh(osc/4). ∎

So if what was lost has length R in the code's units (v = 1), no score of a class is off by more than R, osc ≤ 2R, KL ≤ R²/2.

## 6. What can be promised

The simplest version of the learner keeps every moment, moves at one rate η, forgets nothing and is told each answer at once. Of that one everything can be said.

> **6.1 PROVED.** For every sequence of moments and answers, chosen by anybody in any way, and for every point U:
>
> Σ_t [ L_t(F_t) − L_t(U) ] = (‖U‖² − ‖U − F_{T+1}‖²)/2η + (η/2) Σ_t ‖ε_t‖²_K − Σ_t KL(p_{F_t} ‖ p_U)

*Proof.* Write A for the log of the sum of exponentials. A(u) = A(f) + ⟨p_f, u − f⟩ + KL(p_f ‖ p_u), so L_t(F) − L_t(U) = (u_y − f_y) − ⟨p_f, u − f⟩ − KL = ⟨∇-step, U − F⟩ − KL, and ⟨ε_t K_t, U − F_t⟩ is what ‖U − F_{t+1}‖² = ‖U − F_t‖² − 2η⟨ε_tK_t, U − F_t⟩ + η²‖ε_tK_t‖² has in the middle. Add up; F₁ = 0. ∎ (‖ε‖²_K is ‖ε_t K_t‖² = |ε|²(v_b/v + 1) in the code's units.)

The books balance to 10⁻⁸ in the test, for answers by chance, for the least expected answer every time and for the same one every time.

> **6.2 PROVED.** Hence, with d² the largest squared distance between the rows of two answers (2 for classes) and κ̄ = 1 + v_b/v:
>
> Σ_t L_t(F_t) ≤ ( Σ_t L_t(U) + ‖U‖²/2η ) / (1 − 0.204 d² η κ̄)

*Proof.* ε = (1 − p_y)(δ_y − a mean of other rows), so |ε|² ≤ (1 − p_y)² d², and (1 − p)² ≤ 0.4075 (−log p) for every p. Drop the terms that help. ∎

With U = 0 and the code's rates for the body (the two halves and b together, ηκ̄ = 0.0061): **the free half alone is never more than 0.25 % worse than people in general on classes, whatever is done to it.** (At the rate it had until 20 December 2026, 0.062, it was 2.6 %.) And against any other way of being, U, the price of not having known it is ‖U‖²/2η once, however long they play. For things the rows lie further apart: the widest two of a moment 9, squared, on average and 12.8 at most, where two classes are 2 (**MEASURED**, `rows`). So there the promise is 1.6 % for what is looked at, and 0.5 % for goals, which move at a third of the rate.

**What is not covered, and why no theorem is claimed for the code itself.** (a) Merging and giving way add up to |ε|√(1 − κ²)‖U − F‖ a tick, which is larger than what is gained: no bound that comes out this way says anything. (b) The rate of a moment falls with its visits, 1/√(1 + n/120). (c) Two halves move at once and fade. (d) The answer is a second late, and the steps between are taken without it. (e) The ten seconds after somebody takes their body back count twice. (f) `body` is four questions pushed together. (g) The learned half (section 14) takes another kind of step. For the code as it is we have 5.2 and this:

> **6.3 PROVED.** Between two givings way and without fading, α_j = Σ_t η_t κ_t ε_t over the ticks that went to j, exactly. So the surprises at each held moment, weighted by η_tκ_t, average α_j / Σ_t η_tκ_t: they go to nothing as long as α_j grows more slowly than the sum of the weights, for any sequence, random or not.

That is the property Angelopoulos, Jordan and Tibshirani (2025) call gradient equilibrium. In words: *at every kind of moment it holds, how often each thing was done and how often it was expected come to agree.* A test adds the pushes up by hand on the live loop and compares.

**What not standing still costs.** A rate that never goes to nothing can follow somebody who changes. It also never stops shaking.

> **6.4 PROVED, to first order in η.** Let a moment be met again and again, its answers have the chances p, and each answer hold for m ticks in a row. At rest the guess is off by (η m / 4)(1 − Σp_i²) nats a tick, on average.

*Proof.* Near the resting place a leaning moves by −ηH(α − α*) + ηξ, with H = diag p − ppᵀ, and the spread of ξ over many ticks is mH (a draw has the spread H, and m ticks share one). The spread C of α at rest solves HC + CH = ηmH, so C = (ηm/2) I where H can see. The cost is ½ tr HC = (ηm/4) tr H, and tr H = 1 − Σp_i². ∎ (Simulated for twelve cases: within 5 %, and held by a test.)

A tick of the body is answered a second later, so m is 10 at most; as measured, it is 5 (`looks`, section 14). At the rate 0.06 that the two halves had together until 20 December 2026, a moment whose answers have 1 − Σp² = ½ then costs 0.038 nats, 0.055 bits, for as long as one lives (twice that at m = 10). That is as much as there is to learn about somebody's eye. At that rate the eye was in fact foretold 0.049 bits a moment worse on a second day than at the present one (section 14, how fast).

**NOT SHOWN:** that α_j stays small on a real person; that the weighted sum of the questions falls every minute (it need not and should not be said; owner's 8.4).

## 7. The Bayes side: in how many directions, and how sure

Read the free half as a Gaussian process: before anything is seen every leaning is a random function with spread v and the kernel k, and one second at a held moment reads each leaning once with noise of variance 5. Then with K the table of nearness and Σ the noise of each held moment over v,

```
directions with evidence = tr K(K + Σ)⁻¹            how well z is known = k_zᵀ (K + Σ)⁻¹ k_z  ∈ [0, 1]
```

> **7.1 PROVED.** Under that model the second is exactly the share of the first unsureness that is gone, 1 − (posterior variance)/(prior variance), and the first is the expected squared length of the posterior mean in the space, per leaning. The learned half's tr(I − PS⁻¹) is the same quantity for its c, so the two may be added.

*Proof.* The posterior variance at z is v(1 − k_zᵀ(K + Σ)⁻¹k_z). The posterior mean is Σ_j a_j k(z_j, ·) with a = (K + Σ)⁻¹y and y of variance v(K + Σ), so E aᵀKa/v = tr K(K + Σ)⁻¹. ∎

Why 5: an answer with the chance p carries p(1 − p) of information about its own score a look, a second of the body is about one look (section 14), and 1/(p(1 − p)) is 5 at p = 0.28. (As measured it is nearer two looks, so this too is on the careful side.)

**It is an approximation, in five ways.** Answers are not readings with noise: for a rare answer (p = 0.01) a second tells twenty times less than is counted, so *rare things are known less well than it says*. Only the body's visits are counted. Moments that were merged are counted as if they had been the same. The mean the code holds comes from gradient steps and is not the posterior mean. And the numbers are as old as the last `settle()`. It is good enough to say how much of somebody is known, and it is not a promise. **MEASURED** (`sure`, 12 walkers not trained on; the second day asked of the point as the first day left it): how well z is known comes out nearly the same at every moment, between 0.3 and 0.5, because what is known along the learned ways is known everywhere at once. And where it says more, the point does not foretell more: for the body 0.0157 bits a moment less than people in general where it says 0.3 to 0.4, and 0.0141 where it says 0.4 to 0.5; for the eye 0.034 and 0.025. So it says *how much* of them is known. **NOT SHOWN:** that it says *where*.

*A mistake found here:* since the point has a learned half (section 14), v is 0.02 and not 1, and the noise was still held against 1. After twelve minutes the panel said 52 directions where the evidence carried 34. Corrected, with a test. **MEASURED** (`sure`, the same 12 walkers, with the final network): it says 36 at the end of the first day (31 to 38), and 15 on the next morning, when what that day brought has been let go.

## 8. When two people are two points

Let people meet moments by some law μ and answer by P(· | x). Let L(F) be the expected loss.

> **8.1 PROVED.** If some F in H gives exactly P(· | x) at almost every moment they meet, it is the least of L, and any other least F gives the same chances there. So two people who meet the same moments and do the same things with the same chances have the same point, as far as it can be seen (up to 3.2), and two whose chances differ at some moments both meet have different ones.

*Proof.* The expected push is zero there (4.2), L is convex, and its second derivative along G is the expected spread of ⟨v_G(z), δ_y⟩ over the answers under p̃, which is zero only if G adds the same to all answers open there. ∎

The code comes near that point and not to it: its rate never goes to nothing, on purpose, so the point keeps moving about. A test plays two records of one invented way of being and one of another; the first two end about a third as far apart as either from the third, or less.

**What is invisible to the point,** by construction:

- everything more than 3.2 seconds ago, except how long they have stood, walked and looked, and whom they have met;
- where in the world they are: only what is around the body, never a coordinate;
- what was said, and why anything was done;
- what differs inside one class: two people who turn by 10° and by 20° turn alike;
- that somebody is drawn to wells when near and to boats when far, except as far as z itself says what is near: at one z a thing is leant to by a sum over its description, without products;
- how *often* they find themselves in a kind of moment. That is μ and not P. Two people who do the same things at wells, and of whom one spends the day at them, differ only in what brings them there;
- whatever the shared network does not tell apart: if two moments have one z, the point holds their mixture;
- and whatever is done alike by everybody. That is what 0 is.

So the point is a way of behaving and not an identity. Whether two real people have different ones, day after day, is the question T3 asks. **NOT SHOWN.**

## 9. Evaluation

**The score.** A moment is guessed, then seen, then scored, then learned from. The gain over a rival is a number of bits a moment, rival minus point. Moments at which something changed are scored for *which* change it was, given that there was one: −log p_y/(1 − p_c). Picking out those moments and scoring the whole guess there would reward whoever cries "change" all the time, because the moments at which that was wrong have been left out (the forecaster's dilemma; Lerch and others 2017). By 4.3's splitting, scoring "which" is proper by itself.

**The bound.** Let d_g be the sum of the gains in stretch g of ten seconds and n_g how many moments it has. r = Σd_g/Σn_g, and with G stretches

```
se² = G/(G − 1) · Σ_g (d_g − r n_g)² / (Σ_g n_g)²          lower end = r − 1.645 se
```

This is the delta method for a ratio, and it is right when stretches are many and not too much alike (**PROVED**, textbook). Whether 30 are many: **MEASURED** (`cover`, 8 walkers of a small flat field with the first small network, since the village's walkers have two days each and this takes sixty; sessions of ten minutes, each session's bound against the mean of all of that walker's): the true gain lies above the bound in 95.6 % of sessions for the body, 91.2 for which way it changed, 95.6 for the eye, 95.2 for which way, 96.0 for acts, 91.9 for which act, 93.7 for goals. So: a shade too bold where something changed, and about right elsewhere. Neighbouring stretches are hardly alike (0.02 to 0.09; 0.23 for acts, which makes theirs wider, not narrower). Thirty stretches are enough for the body and the eye and few for acts.

**Three rivals at once.** "It knows you" needs all of them beaten.

> **9.1 PROVED.** No correction is needed. If it is untrue, at least one rival is not beaten, and the claim needs that one's bound to be above zero as well, which happens at most 5 % of the time.

(The intersection–union test.) The other way round a correction *is* needed: if a page is happy when *any* of the five questions passes, the five chances of being wrong add up. Say for each question what it is, as the page does.

**Looking all the time.** A bound that is wrong in one of twenty sessions when looked at once, at the end, is wrong at *some* moment far more often, and the panel looks all the time. **MEASURED** (`cover`, evenings put together so that the true gain is exactly zero): looked at after every stretch, the plain bound says "better" wrongly at some moment of the first hour in 15 to 30 % of evenings, depending on the question, and of three hours in 21 to 39 %. `knows` therefore goes by a bound that holds at every moment at once, a one-sided asymptotic confidence sequence (Waudby-Smith and others 2021, Prop. B.1):

```
lower end = r − se · sqrt( 2(a + 1)/a · log(1 + sqrt(a + 1)/0.1) ),      a = 0.422 · (minutes)
```

over whole minutes, at the earliest after ten. That is 2.78 standard errors at a quarter of an hour where 1.645 would do for one look, so it takes about 2.9 times the evidence. Wrong at some moment of the first hour: 0.2 to 2.4 %, of three hours: up to 3.3 %. Only *which act* was worse: acts are few, some count for much, and a mean over ten minutes of them is not tame yet. Said from ten minutes on it was wrong in 5.7, 7.0 and 8.3 % of evenings of half an hour, one hour and three; from twenty minutes on, as it is now, in 3.0, 4.5 and 6.0 %.

**Somebody else's point** has to be there to be beaten. Until 20 December 2026 the browser had none, the third comparison was people in general over again, and the page would have said "better than somebody else's point". Now nothing is said without one, and the network brings an invented walker's. To beat an invented walker does not show that it is this person and nobody else. Only T3 does.

**The second day is asked of the point as the first day left it.** After the first day a night passes (14.6) and from then on nothing is learned. A point that goes on learning is soon right about whoever the second day belongs to. **MEASURED** (`study`, sixty walkers): a *stranger's* point that goes on learning beats people in general at changes on 58 of 60 second days. Held still, strangers' points do that 19 times in 100, and the walkers' own 54 times of 60. So T4 asked of a point that goes on learning shows nothing about the first day. Whether the point is held still before the night or after makes no difference without E (the night only drops `fast`, which the first day filled; to the last digit the same bits); with E it has to be after, because the night is what turns "how they were" into "who they are".

**T3: ten people, two days.** Each second day is given to the point, out of ten learned on the first days, that is least surprised by it. Passed at five or more right.

> **9.2 PROVED.** Under shuffling (whose day is whose is drawn at random), five or more right has the chance 13,264/10! = 0.00366 at most, whatever the days picked. The owner's 0.0016 is that of ten separate coins of 1 in 10, and shuffling ten names is not that.

*Proof.* Let a₁, a₂ … be how many days picked each point. The number of ways to give j days to the point they picked, no point twice, is the j-th elementary symmetric polynomial e_j(a) (rooks on a board), the remaining names go in (10 − j)! ways, and inclusion and exclusion give Σ_{h ≥ 5} Σ_{j ≥ h} (−1)^{j−h} C(j, h) e_j(a)(10 − j)!. Over all 42 ways ten days can fall on ten points this is largest when each picked another: 13,264. ∎ (`luck`, and a test.)

Five of ten is therefore still far beyond luck (3 of ten: 8.0 %; 4: 1.9 %; 5: 0.37 %). What it can find: if each person is known again with the chance 0.3, the test passes 15 times in 100; 0.4: 37; 0.5: 62; 0.6: 83; 0.7: 95. With ten people, T3 finds a strong effect and misses a middling one. With twenty people five right are just as rare by luck, and come 76 times in 100 at 0.3; half of them right, as the script asks, 5 times.

**MEASURED** (`study`): the same test on sixty invented walkers, in ten drawn at random, gives 8.0 right after twelve minutes of a first day (7.0 to 8.9), 7.3 after three and 6.0 after one. By one question alone: the eye 6.8, the body 6.2, acts 3.1, goals 2.3, people 1.2. Invented walkers differ because they were made to.

**T4: nine of ten gain at changes.** By luck 11/1024 = 0.0107. At a true share of 0.8 it passes 38 times in 100, 0.9: 74, 0.95: 91. T4 cannot show by itself that a point is *somebody's*: people in general were learned from invented walkers, so every real person's point may beat them by learning what real people have in common. The analysis plan therefore asks T4 a second time against the mean of the other nine points, and all ten days at once (`together`): are they less surprised by their own points than when the days are handed round 20,000 times?

**Only what they did themselves.** A saved day may hold a stretch in which the echo had the body. It walks as their point says, so their point would be asked about itself. `friends.ts` leaves every such tick out (a test holds it to that), and the plan asks people not to let the echo play on the two days.

**Four ways in which T3 could pass without knowing the person.** Handing the days round does not show them, because each goes round with the day.

- *The same village on both days.* The point may have learned a place and not a person. **MEASURED** (`place`: forty walkers, each one's second day walked in a village where *another* had learned). The point of whoever walked is 154 bits a day less surprised than the points of those who had never been there (standard error 14), and the points of those who had learned there are 12 (9). Among ten, whoever walked is named 77 times in 100, and whoever learned there 4. So what the point learns of these walkers is them and hardly the place. With real people it has not been measured.
- *The same device.* A thumb and a mouse move an eye differently, and that is learned in minutes. **MEASURED** (`study`): among the 34 walkers who had keys on both days 9.0 of ten are known again (8.1 to 9.9), among the 17 with a thumb 8.0 (5.4 to 10). So these walkers are *not* known by their device. Real thumbs and mice may differ more than ours.
- *The same hour or weather*, if the days are short. A day of the world is twelve minutes, so twenty minutes of play pass through all of it.
- *The same build of the village.* It changes often. If some had both days before a change and others both after, their points could differ by the change. Nothing has been measured about this, and the plan shuts it out: one build for everybody, until the last file is in.

On invented walkers neither of the first two does the work. It costs nothing to shut them out for people as well. So everybody plays the first day in one village and the second in another, the same two for all ten, with the same kind of device, and what device it was is written down.

**T5: a friend tells two echoes apart.** One answer a friend; 15 of 20 right are needed (exact one-sided 95 %), and at a true 70 % that happens 42 times in 100; with 40 friends 26 are needed and it is 81 in 100.

## 10. Acting

The guess is about a second from now and is asked twice a second. The echo draws again with the chance 1/2 and otherwise goes on (`act.ts`).

> **10.1 PROVED.** Let what somebody does, at a moment that stays as it is, be a Markov chain with the one-second table P: what they do when the second is over, given what they do now. The echo's half-second table is E = (I + P)/2. It does every thing in exactly the person's share of the time. Somebody who sets off at a rate a and stops at a rate s has, with x = a + s, spells that last x/(1 − e^{−x}) times as long in the echo as in the person.

*Proof.* πP = π gives πE = π. For two states P = Π + e^{−x}(I − Π), so the echo leaves standing with the chance (a/x)(1 − e^{−x})/2 a half second and stands 1/((a/x)(1 − e^{−x})) seconds on average, against 1/a. ∎

For somebody who changes about every ten seconds that is 1.10 times; every two, 1.6. Redrawing every time would about halve every spell. Every slower habit is slowed as well and none is quickened: the eigenvalues of E are (1 + e^{μ})/2 ≥ e^{μ/2}. It could be made exact, by drawing from P^{1/2}; that is not worth a matrix root twice a second.

**The network answers another question.** P is about the end of the second. The network is asked how far a body *comes* in the second, since that is what a record shows without a doubt, and "stood" is "came less than r = 0.25 m". Until 20 December 2026 the one was drawn with as if it were the other. The theorem was right and did not hold for the code.

> **10.2 PROVED.** Let a body that goes at v stop at a constant rate and brake at B = 10 m/s². It is seen to have come less than r only if it begins to stop within the first part θ = r/v − v/2B of the second. So if the network says "stood" with the chance p, the chance that the body stops before the second is over is 1 − (1 − p)^{1/θ}. Let a body that stands set off at a constant rate, gather speed at 7 m/s² and walk at w = 1.65 m/s. It is seen to have stood unless it sets off in the first part θ′ = 1 − r/w − w/14 of the second, and it still stands when the second is over with the chance p^{1/θ′}.

*Proof.* Who begins to stop after τ seconds comes vτ + v²/2B, less than r iff τ < θ, and that happens with the chance 1 − e^{−sθ} = p; by the end, 1 − e^{−s}. Who sets off after τ comes w(1 − τ) − w²/14, at least r iff τ ≤ θ′; so p = e^{−aθ′}, and standing all the second is e^{−a}. ∎ (`afterwards` adds half a tick to both, since a change begins on a tick. Who stops and sets off again within one second is left out.)

At 1.65 m/s θ is 0.12. So an echo that drew with the answer as it stood stopped an eighth as often as its person at the same moment. **MEASURED** (`dwell`, somebody with known rates put through the player): who sets off 0.05 times a second and stops 0.08 times walks 38 % of the time, in spells of 12.5 seconds. Their echo now walks 38 % of it in spells of 13.4, as 10.1 says it must (13.3). Before, it would have walked 80 % of it, in spells of 107. For running there is no such reckoning (a run is a mean speed); its three parts were counted on 150 invented walkers. Of those who go at 1.65 m/s the network's answer says 2.6 in 100 for "stood", 19.5 stand a second on, and the formula makes 19.6 of the 2.6. Both are held by tests.

> **10.3 PROVED.** If the goal is drawn from the person's chances of a goal and the body from its chances given that goal, the body's chances are the person's: Σ_G P(G | x) P(a | x, G) = P(a | x).

(`bend` is taught exactly that second factor, from people in general. The person's own leaning is added to it, so for them it is an approximation.)

> **10.4 PROVED.** Taking out ways that are blocked and drawing from the rest is drawing from the person *given* that the way is open, and costs −log p(open) nats and no more. An act the echo may not do is taken out of the process and leaves every other act's rate as it was: thinning a point process is exact.

**The eye, given the way.** The network is asked about the body and the eye apart. But people look where they go, and drawn apart the eye of an echo strayed further and further from its way. So the way is drawn first, and then the eye:

```
log P(b | a, z) = log P(b | z) − 1.2 · (how far b leaves the eye off the way a, in radians) + const
```

1.2 is the number of greatest likelihood on 41,504 moments of the training walkers. On 15,817 moments of others the eye's surprise falls from 1.2139 to 1.1516 nats with it, and to 1.1398 with ten free steps in place of the straight line. It is not exact, and in a way one can say: P(b | z) has the way in it already, as far as z tells it, so a part of it is counted twice. The eye keeps its own chances only if the factor's mean over the ways is the same for every b. So divide by that mean:

```
P(b | a, z) ∝ P(b | z) · e^(−β·off(a, b)) / Σ_a' P(a' | z) e^(−β·off(a', b))
```

**MEASURED** (`eye`, 12 walkers, 9,558 moments at which they were on their way a second later, the way they took being given):

| | the eye's surprise, nats | it expects the eye off the way by, radians | how far the eye's own chances move |
|---|---|---|---|
| the two drawn apart | 1.7225 | 0.573 | 0 |
| as it is, 1.2 | 1.6897 | 0.472 | 0.082 |
| divided by the mean, at 2.0 | 1.6393 | 0.491 | 0.035 |
| what they did | | 0.494 | |

The last column is total variation. So the second form is better in all three at once, by two and a half times as much in surprise. It costs one more sum over the ways at each draw. *It is not in the player yet:* what was measured of the echo tonight was measured with the first, and the two should not be mixed.

> **10.5 PROVED.** Which thing is looked at and how the eye turns are one event: a thing i lies in one class c(i) of turns. So P(look at i | turn in c) = P(i)/P(c) for the things that lie there, and drawing the turn and then the thing gives every thing its own chance, as long as the turn has its own. (The two answers come from two parts of the network, and nothing makes the things in a class add up to no more than the class. Where they do, the first ones in the row are taken.)

**What follows for a whole walk is not shown by any of this.** The theorems hold the moment still, and a body that moves changes its moment. Small errors of one-second guesses lead to moments the person never had, and there the guess is people in general; imitation that only clones can be off by an error that grows with the square of the time (Ross, Gordon and Bagnell 2011). A goal is what keeps the echo from wandering. So it has to be measured.

**Does it move like them?** **MEASURED** (`alike`): sixty walkers kept apart from the training are watched for twelve minutes; then the echo of each walks for twelve minutes in another village. Nine plain facts are read off every walk: stops a minute, the share of standing, how long a stop lasts, pace, the share of running, how far the eye is off the way, how much the eye and the body turn in a second, jumps a minute. Of two echoes, their own and another's, their own is the nearer to somebody's next day 65 times in 100 (59 to 71, leaving out one person after another; by chance 50, and handing the echoes round gave as much in none of 4,000 draws). Of two people's first days, their own is the nearer 81 times in 100 (75 to 87), and no echo can be expected to be more like somebody than they are themselves.

What limits it: the nine facts were chosen by us, after a first look at what echoes did wrong. The player was mended on the first 24 of the sixty, so the other 36 are counted by themselves: 65 in 100 (57 to 72), where their own first days give 80. What *all* echoes do differently falls out of the question, as it does for a friend who is shown two of them: an echo's eye is 0.75 radians off its way where a walker's is 0.48, its body turns half as much, it runs half as often, and it stops 9 times a minute where they stop 12. And everybody in it is invented. **NOT SHOWN:** that an echo is nearer to its person than an echo of people in general is. That came out for 37 of 60, but for only 19 of the 36.

## 11. The skill and its leash

While nobody plays, a correction Δψ is learned by PPO, the same for everybody, starting at nothing:

```
π_ψ = softmax( log π_u + Δψ )          L(ψ) = (1 − λ) L_PPO + λ E_x KL(π_u ‖ π_ψ)
```

π_u is the person's own answer about the body, with the goal in it and turned to the end of the second (10.2), frozen.

> **11.1 PROVED.** KL(π_u ‖ π_ψ) is how many nats more the skilled echo would be surprised than the person's point, at each draw, by somebody who does when the second is over what π_u says. So the leash is in the currency of section 9, but not of the very question that is scored there: that one is how far they came in the second.

> **11.2 PROVED.** One decision: the two differ by at most √(KL/2) in total variation (Pinsker). An episode of T draws, its path as a whole, against the person's own: KL(paths) = E_{the person's paths} Σ_t KL_t exactly, hence total variation ≤ √(T·K̄/2) with K̄ the mean leash along the *person's* paths; and ≤ Σ_t E_{the echo's paths} TV_t. With a discount γ, what is met differs by at most γ/(1 − γ) times the mean TV, and a reward within ±r by at most 2rγ/(1 − γ) · TV̄ beyond the one-step difference (Achiam and others 2017, Theorem 1, after Kakade and Langford 2002).

*Proof of the first two.* The world answers both alike, so its factors cancel in the ratio of two paths, and the logarithm of a product is a sum. For the second, change the policy one step at a time. ∎ (All paths of small worlds are added up in the test.)

> **11.3 PROVED.** If Δψ is never more than c apart over the open ways, KL ≤ c²/8 (5.4).

> **11.4 PROVED.** The best policy for (1 − λ)E_π[G] − λKL(π_u ‖ π), G the gain of each way, is π(a) = λπ_u(a)/(μ − (1 − λ)G(a)). It keeps every habit: π(a) ≥ π_u(a)/(1 + (1 − λ) osc(G)/λ).

*Proof.* Set the derivative with respect to π(a) to a constant μ. All chances are positive, so μ > (1 − λ) max G; and were μ > λ + (1 − λ) max G the chances would add up to less than 1. So μ − (1 − λ)G(a) ≤ λ + (1 − λ) osc(G). ∎ This is the difference between this direction of KL and the other: a pause the person makes one time in fifty stays, less often by a known factor at most, however little it earns.

**What the night cannot change** (by construction): the point; what is wanted: goals and acts are drawn from the person's frozen answers and Δψ has 33 numbers, all of them about the body. **What it can change although no number of theirs moves:** how *often* a goal or an act happens, because a body that gets there without being stuck meets other moments. So "the skill never touches what they want" is true of the chances at a moment and not of the diary of a day.

**The leash says how far, not where to.** The first reward told of walking on into something only after five seconds of it. An echo that knows the ways hardly ever stands against one thing for so long. So to the learner it cost nothing, while coming there sooner paid, and by 11.4 the best correction then leans towards pushing on, and the more so the looser the leash. That is what came out: 29 seconds an hour against something without the skill, 42, 59 and 92 with it, at λ = 0.2, 0.06 and 0.02 (the night's own exam in `packages/sim`, after 55 rounds). The seconds are what the exam asks for, so since 20 December 2026 the first one is told, and every fifth after it. A reward has to speak of the same thing as the exam.

λ has no absolute meaning: gains are brought to spread 1 in each round, so the same λ holds tighter where gains are small. The exam is what decides.

**The exam of the night** (T6) asks for two things at once: that echoes stand against things for half as long, and that at most ten points fewer of them are taken for their own person. One skill has sat it, twice: 230 rounds of practice with the copies of 64 invented people in 64 villages (`packages/sim/scripts/night.ts`, the final network and this player). Both times echoes of the same 64 people walked in four places nobody had practised in, the same people and places in every row. The intervals come from leaving out one person after another.

**MEASURED, the first exam** (`exam`): 72 echoes for ten minutes each, every one asked of all 64 points.

| λ | seconds an hour against something, on the way somewhere | of what it is without | taken for themselves, in 100 (luck 1.6) | fewer than without, points |
|---|---|---|---|---|
| no skill | 7.2 (2.7 to 11.7) | | 17 (8 to 26) | |
| 0.5 | 5.0 (2.7 to 7.3) | 0.69 (0.09 to 1.29) | 21 (10 to 32) | −4 (−15 to 7) |
| 0.2 | 6.0 (2.9 to 9.1) | 0.84 (0.09 to 1.58) | 31 (20 to 41) | −14 (−27 to −1) |
| 0.06 | 10.2 (5.6 to 14.8) | 1.41 (0.22 to 2.60) | 18 (9 to 28) | −1 (−12 to 9) |
| 0.02 | 8.7 (2.3 to 15.1) | 1.21 (−0.01 to 2.43) | 15 (6 to 25) | 1 (−9 to 12) |

No leash passed, so no skill is used. It was the seconds that failed, in every row. The other half, whose walking it is, was not seen to be lost, and that is less than to say it was kept. For an exam of this size cannot decide it. Each row has eight to ten hours on the way somewhere, and 40 to 89 such seconds in them, in all. The intervals hold a half and no change at all, and to tell the one from the other takes about six times as many hours. A fall of ten points is within luck as well (give or take eleven). Longer walks do not help with that: it takes about five times as many echoes. Nor does a finer count: drawn against nine others instead of sixty-three, a difference is still known only to within eleven points.

So a longer one was written down before anything sat it (C120): an hour of each of 72 echoes for the seconds, and 360 echoes asked of, each against its own point and nine others drawn. The rule stayed as it was, and that the same skill would sit it was decided before it ran. Ten points say more there. Out of sixty-four an echo is taken for its own person 17 times in 100, so one that lost more than half of that could still pass. Out of ten it is more than half of the time, and a fall of ten points leaves four fifths.

**MEASURED, the second exam** (`exam2`):

| λ | seconds an hour against something, on the way somewhere | of what it is without | taken for themselves, in 100 (luck 10) | fewer than without, points | goals reached in an hour |
|---|---|---|---|---|---|
| no skill | 6.7 (4.8 to 8.7) | | 58 (52 to 65) | | 166 (152 to 180) |
| 0.5 | 4.7 (3.3 to 6.1) | 0.70 (0.36 to 1.03) | 59 (52 to 66) | −1 (−7 to 6) | 210 (189 to 230) |
| 0.2 | 8.3 (1.5 to 15.0) | 1.22 (0.22 to 2.23) | 58 (51 to 65) | 0 (−6 to 7) | 251 (232 to 269) |
| 0.06 | 3.6 (2.7 to 4.6) | 0.54 (0.35 to 0.73) | 50 (43 to 58) | 8 (1 to 15) | 335 (315 to 355) |
| 0.02 | 3.3 (2.3 to 4.4) | 0.49 (0.31 to 0.68) | 44 (35 to 52) | 14 (6 to 23) | 390 (373 to 407) |

It says the same: no leash passes, and no skill is used. And it says why.

- *The likeness pays for the seconds.* At the two loose leashes echoes do stand against things for about three seconds an hour less (3.1, 1.1 to 5.1, and 3.4, 1.4 to 5.4), and 8 and 14 in 100 fewer are taken for their own person. All four intervals lie above nothing. The loosest halves the seconds and loses too much. The next one loses less and does not quite halve them.
- *Held tight, it is still them, and no seconds are won that can be told from luck.* At 0.5 and 0.2 a fall of ten points lies outside the interval. (In the row 0.2 one single echo stood for 161 of the 428 seconds. That makes the row, and its wide interval.)
- *There is little to win.* Without any skill an echo stands against something for seven seconds in an hour on its way. The network knows the ways round things by itself. A perfect skill would give it back those seven seconds.
- *What it did learn is to hurry.* With the loosest leash an echo reaches 2.3 times as many goals in an hour as without a skill (2.2 to 2.5), with the tightest still 1.3 times (1.1 to 1.4). It is on its way somewhere for 83 % of its time, and not for 68. The first exam had the same, 2.4 and 1.3 times. No wish was touched: the body gets there sooner, and so its next wish comes sooner. The instruction warns of exactly this: pay for speed and the echo becomes a courier (11.5). The reward pays nothing for speed, but the discount beside it does (11.4): at γ = 0.99 for each half second, a goal reached ten seconds later is worth 18 % less. A goal takes 14 seconds on average, so the discount takes a quarter off its worth. (That a goal may be let go on the way makes speed pay too, but little: 4 in 100 are.) Every story here ends by itself, so it needs no discount, and before another night it should go (γ = 1 within a goal).

What had been foretold of this exam from the first one came out about so: a fall is known to within 6 to 9 points (foretold: 6 at best), and what is left of the seconds to within 35 to 48 % of itself (foretold: a little more than a third), but for the row with that one echo.

**NOT SHOWN:** that no leash could pass. At 0.06 the rule lies within both intervals, and all of this is one skill after one night. Nor that the hurry is what costs the likeness: it is likely, and it was not tried. And the places were new to the skill, but the people were not: they are the 64 whose copies it had practised with.

## 12. The copy that may leave the device

Section 14 of the instruction wants the point to leave only as a table over random waves, within KL 0.01 of the original on 1,000 moments. With φ_a(z) = √(2/D) cos(ω_a·z + β_a), ω ~ N(0, I/ℓ²), φ(z)·φ(z') is k(z, z') on average (Rahimi and Recht 2007).

> **12.1 PROVED.** Written over D waves, h is right on average at every moment, and off by E|ĥ(z) − h(z)|² = (‖h‖² + ½R(z) − |h(z)|²)/D with |R(z)| ≤ ‖h‖²: at most 1.5 ‖h‖²/D, all leanings together.

*Proof.* ĥ(z) is a mean of D independent 2cos(ω·z + β) Σ_j α_j cos(ω·z_j + β). Averaging 4cos²(A)cos(B_i)cos(B_j) over β gives cos(B_i − B_j) + ½cos(2A − B_i − B_j); over ω the first gives k(z_i, z_j) and the second k(z − z_i, z_j − z), whose sum R(z) is the inner product of two functions as long as h. ∎

> **12.2 PROVED, to second order.** KL ≈ ½ the spread of the errors under the guess, so on average it is about Σ_q Σ_i p_i ‖h_i‖²/2D, h_i the part of h that belongs to answer i. To be within 0.01 nats on average takes D ≈ 50 Σ_q Σ_i p_i ‖h_i‖² waves; to be within it at all of 1,000 moments, about log 1,000 times that.

**MEASURED** (`copy`, six walkers, twelve minutes each, tried on 1,000 moments of their next day): ‖h‖² is 1 at the rates in use, so few waves are enough. With 128, nothing fitted, the KL is 0.0004 nats on average and 0.0056 at most; with 512, 0.0001 and 0.0014. The square error is 58 to 65 % of the bound.

The code does not write the sum over the waves, it *fits* the table to what the point says at its own moments and at some recent ones, cuts it to as few directions as will do, and measures the KL at those recent ones. (The place c goes into the copy as it is.) What it promises is the **mean** there: at most 0.01, and at most 3 % of what sets the person apart from people in general. On the same 1,000 moments of another day, which it was not fitted to, the KL was 0.0008 on average, 0.0021 at the 95th of a hundred and 0.0069 at most, with one direction for each of the six. So on these walkers the instruction's sentence held in its strict reading as well, at every moment. That is measured and not promised: the further somebody leaves the ways others differ in, the longer h is, and the further off a copy can be.

**What a copy still tells.** It holds no moment. But it is the same function, and where a function of this space is far from nothing, something was seen. **MEASURED** (`copy`): climb on the table of a copy, from any place at all, to where it leans most, and in 61 of 100 tries you end at a kind of moment its person had had. On *somebody else's* copy you end at such a one in 57. And how strongly a table leans at a moment tells the walker's own moments from another's 55 times in 100, where luck gives 50. So the table says which kinds of moments people have, and hardly whose they were. (That is so beside a learned half and at the present rates. The further somebody leaves the ways others differ in, the more there is in the table.)

What is theirs in a copy is the place c, which travels as it is. **MEASURED** (`ways --what days`): of 40 walkers' first days, the one whose place lies nearest to that of a second day is the same walker's for 28 of 40. Luck gives one. So whoever holds two copies can find out that they are of one person. A copy must be treated as what it came from: personal, erasable, never given to anybody it was not meant for. That is not what "compiled" suggests. (The privacy page says that the way somebody moves can give them away like a fingerprint, and that it is treated as one.)

### How long an answer takes them

How somebody writes (C129) is the same idea as the point, small enough to be written out. How long until the first letter and how
long a key takes are positive with a long tail, so their logarithms x are taken as normal. People in general have the middle m₀ (two
seconds; 55 thousandths a key) and the spread s₀ (0.2; 0.15), believed as much as κ = 4 lines. After n lines of somebody's own

    m = (κ m₀ + Σ x) / (κ + n),      s² = ( κ (s₀² + (m₀ − m)²) + Σ (x − m)² ) / (κ + n)

so after n lines m has gone n / (n + 4) of the way to their own mean: half after four, three quarters after twelve. Σ (x − m)² is
Σx² − 2mΣx + nm², and that is why n, Σx and Σx² are enough to keep. Seconds stopped and letters taken back are counted for each letter
sent, against four lines of forty letters that had none. An answer of L letters then takes

    exp(m_b + s_b ε₁) + exp(m_k + s_k ε₂) · L · (1 + 2 · back) + stops · L · E,      ε normal, E exponential with mean 1,

twice `back` because a letter taken back is a key to write it and a key to take it away. Over twenty seconds it is drawn anew, evenly
between fifteen and twenty. m₀, s₀ and κ were chosen and not measured.

How long somebody leaves their agent waiting (C130) is written as the acts of section 1 are, by a rate λ(w) of an answer coming now when
none has come for w seconds: the chance of none by w is S(w) = exp(−∫₀ʷ λ). λ is taken as one number in each of eleven stretches from
0 to two hours. In stretch b there were d_b answers in e_b seconds of waiting, and with the rate over all stretches λ̄ = Σd / Σe

    λ_b = (d_b + 1) / (e_b + 1/λ̄).

A wait that ended with no answer adds to every e_b it went through and to no d_b. The chance of an answer in the next v seconds after w
without one is 1 − S(w + v) / S(w). That is so for somebody who still has the window open. How often an answer comes at all is not S's to
say, because a window that is closed ends the wait too: `forenod rhythm` counts that, and gives the middle of those that came.

## 13. Invented villagers

A villager leans by a table of random numbers over 256 waves, and, where the network knows how people differ, by a place drawn from N(0, S).

> **13.1 PROVED.** The instruction calls it "a random draw from H". It is a random function with H's own smoothness, and it is not an element of H: cosines do not die out far away, and everything in the Gaussian space does (1.1). A true Gaussian process draw is not one either, with probability 1 (Kanagawa and others 2018, Cor. 4.10). But for any finite number of moments there is an element of H that agrees with it at all of them exactly (2.1), so nobody who meets a villager could tell.

How far villagers lie from people in general is S, which was measured on invented walkers. **NOT SHOWN:** that real people lie as far apart, or along the same ways.

## 14. The ways people differ (C122)

The space has no end, but people do not differ every way alike. So the kernel has a part that is learned from other people, for each question its own:

```
D(z)c = M((Vc) ∘ tanh(Qz + β)) + M₀c          48 numbers c for each of the four questions
before anything is seen   c ~ N(0, S + E)      after some of it   c ~ N(c, P)
P⁻¹ ← P⁻¹ + τ Σ u'u'ᵀ      u' = D(z)ᵀ ε'        Σ ε'ε'ᵀ how curved the loss is at the present guess
c   ← c + τ P u            u  = D(z)ᵀ ε         ε the surprise
```

S is how far people lie apart for good, E how far anybody lies from themselves from one day to another. A network that was not taught E has S alone, and everything below holds with E = 0 and one day without an end.

> **14.1 PROVED.** It is still one point of one space (1.1), and the first step is a step of its kernel: from P = S + E, c moves by τPD(z)ᵀε, so the leaning at z' moves by τ D(z')(S + E)D(z)ᵀε. Nothing is carried from one question to another, because the kernel is nothing between two questions.

> **14.2 PROVED.** Nobody is confined to the ways others differ in, because of the other half alone (2.2). Any finite D by itself would confine everybody: the leanings it can make are a space of at most 192 dimensions, and for a person outside it the best point in it stays wrong for ever.

### What the update is

The scores are linear in c, so there is nothing to linearise in the model. With Gaussian readings the two lines are Bayes' rule itself, written as Sherman and Morrison do:

> **14.3 PROVED.** For readings y = ⟨u, c⟩ + noise of variance 1/τ the recursion gives exactly the posterior of all readings together, whatever their order. (Test: 400 readings, against the solution in one go, to 10⁻⁵.)

For choices three things are approximated, and only these.

**One: the log chance is taken as quadratic around the present guess.** This is Laplace's method, look by look; for a generalised linear model it is the step of an extended Kalman filter, and of an online natural gradient (Ollivier 2018).

**Two: the curvature is not worked out where it would be dear.** Exactly it is H = w_y(diag p̃ − p̃p̃ᵀ) through the rows: a hundred directions a tick for the body. Instead one answer y' is drawn from p̃ and ε'ε'ᵀ stands for H.

> **14.4 PROVED.** E_{y'~p̃}[ε'ε'ᵀ] = H, if ε' = √w_y (1[y'] − p̃), as the code has it. For the questions of the body, drawn apart, the mixed terms are nothing on average, as they are in H. And Σ_y p̃_y(1[y] − p̃)(1[y] − p̃)ᵀ = H without any chance in it.

The body, the eye and the acts are asked about ten times a second, and the average is soon there. Goals and people are asked about a few times a day. There one draw can miss the direction of the push altogether, and then the push is taken with nothing to hold it. So there every answer is taken, each by its chance. (Found on 20 December 2026: in the trainer, with one draw a row, the places of people with three such rows went to infinity.)

*Why not simply the surprise that came?* E εεᵀ over what really comes is H only where the guess is already right. Somebody who *always* does what was given 0.9 would be counted as telling (1 − p)² = 0.01 a look where it is p(1 − p) = 0.09, and would hardly become known; somebody who always does what was given 0.1 would be counted at 0.81 instead of 0.09, and the first surprises would freeze a wrong place. For acts it is worst: nearly every tick says "nothing began", and its own slope squared is (Δλ)² where the curvature is Δλ, a hundredth. (This is the "empirical Fisher"; Kunstner, Hennig and Balles 2019. The live half has a test for it. The trainer did have this mistake, and it made acts look 5.7 % worse on a second day than without any place, when live they were better.)

> **14.5 PROVED.** For an act the code draws *which* act, by its share, and gives it the weight √(ΔΛ) of the whole tick. On average that is ΔΣ_k λ_kψ_kψ_kᵀ, the tick's exact curvature times a factor between 1 and u/(1 − e^{−u}) + O(u³), u = ΔΛ: too sure by 5 % when one act a second is expected, by less than 1 % in the village.

*Proof.* Add up the squares of the slopes in the table of section 3 over what may happen, each by its chance: (1 − e^{−u}) diag(λ/Λ) − (u³/12 + …)(λ/Λ)(λ/Λ)ᵀ. ∎

**Three: ticks are not new looks.** Ten ticks of the body are answered within the same second, and forty goals in a row by one arrival. Each is taken to the power τ: 0.1 for the body and the eye, 1/30 for goals, 1 for what happens once. This is a composite likelihood: the resting place does not move, only how sure one is. For windows that overlap ten deep, surprises that share a window's part in proportion add up to 1 + 2Σ_{k<10}(1 − k/10) = 10 times the variance of separate ones, which is the 0.1. **MEASURED** (`looks`, 12 walkers on their second day, the surprises compared in the point's own space): they add up to 5.1 times it for the body and the eye, 9.8 times for goals, 1.2 for people, and for acts to just that. So a tick tells about a fifth of a look about the body and a tenth of one about a goal. The code counts half of the first and a third of the second, which is the careful side: it takes longer to know somebody than it need, and is not surer than it may be. It can stay: to take S and E three times as large finds the very same place as to count every tick three times, (S⁻¹/3 + τJ)⁻¹τh = (S⁻¹ + 3τJ)⁻¹3τh, and the table under 14.9b has that. The body and the eye are foretold a shade better so, and goals a shade worse.

### Who they are, and how they are today

> **14.6 PROVED.** Let the place of day d be c_d = s + e_d, with s ~ N(0, S) once and e_d ~ N(0, E) each day anew. Start the day at c ~ N(s, P_s + E), move by 14.3 while it lasts, and when it is over take
>
> G = P_s(P_s + E)⁻¹,  s ← s + G(c − s),  P_s ← P_s − G(P_s + E − P)Gᵀ.
>
> Then at every moment c and P, and after every night s and P_s, are exactly what all the days' readings together say.

*Proof.* Given the day's place, its readings say nothing more about s. And s given c_d is, in the morning's terms, s + G(c_d − s) with the spread P_s − G(P_s + E)Gᵀ. Average that over c_d ~ N(c, P). ∎ (Test: three days, 24 unknowns solved in one go.)

A break of less than four hours is not a night, and changes nothing. What is said on the second day by the point *as the first day left it* (T4) is said by s. It is nearer to people in general than c was: what a day brought is let go. In the trainer's own measure (people never seen, the first day known, the second foretold) this takes goals from 0.8 and 1.1 % worse than without any place to 0.1 % better, and leaves the body as it was. (The numbers of the final network are under 14.9b.)

> **14.7 PROVED.** On the first day tr(I − P(S + E)⁻¹), the number of ways there is evidence in, is the sum of two: tr(I − P_sS⁻¹) of who they are and tr(I − P_eE⁻¹) of how they are today.

*Proof.* With F = S + E and W = F⁻¹(F − P)F⁻¹, the spreads left are S − SWS and E − EWE, so the two traces are tr SW + tr EW = tr FW. ∎ On later days the first has the other days' evidence as well. These are the two numbers the page may show. Neither has a name for anything.

> **14.8 PROVED.** Fading (c ← fc, P ← f²P + (1 − f²)(S + E), and the same for s with S) never makes anything surer than it was nor less sure than at first.

*Proof.* S + E − P ← f²(S + E − P), and likewise for s. ∎ (Half of who somebody is fades in 120 days. On the first day 14.6 stays exact with it. On later ones it is off by about as much as was forgotten in between, a hundredth for a day.)

**Calibration.** For 14.3's readings, and measured in a test for choices: if people do lie as S says, E(s − s*)ᵀP_s⁻¹(s − s*) is the number of ways, and E cᵀ(S + E)⁻¹c = tr(I − P(S + E)⁻¹), the number of ways there is evidence in. So `far()` should be about `known()`, and where it is much less, something else took what belongs to c. **MEASURED** (`ways --what days`, 40 walkers not trained on, after the night): who they are lies 16.5 out where there is evidence in 17.6 ways, and the day's own place, both together, 27.6 out where there is evidence in 32.5. So it is about as sure of who somebody is as it may be, and a little surer of the day than it should be. And the two days of one person, each learned by itself, should lie known/48 apart a way, counted in what the two are unsure by together. (*Proof.* Two places found for one s differ by G(n₁ − n₂), n the noise of a day and of its readings with the spread N, G = P_sN⁻¹; so by 2GNGᵀ = 2P_sGᵀ, and tr G is the number of ways known. ∎) For the body that is 0.27, and 0.32 was found; two different people lie 0.99 apart.

Read again by another network, a point finds its place by least squares over the leanings it had at the moments kept. That is the same evidence a second time, so P is put back to the share that was known. (It was not: one minute of play came back as 45 of 48 ways known.)

### How D, S and E are found

Each invented walker of the training set has a place for each of two days. The lesson for D is always the other day's place: how somebody was on one day has to foretell the other. People in general are held still.

> **14.9 PROVED** (Gaussian readings). If a day brings nothing of its own, that lesson comes to rest where DDᵀ is the true spread between people, and at no other scale, however little one day tells.

*Proof, for one leaning.* Let it be spread σ² between people and a day tell it with noise s². The place found is dy/(d² + s²), and the best d' for the other day is σ²(d² + s²)/(d(σ² + s²)). d' = d only where d² = σ², and d' > d exactly when d² < σ². ∎ A lesson from the *same* day would have learned the noise as well. If a day does bring something, w², the same sum gives d² = σ²s²/(s² + w²): smaller, and right only for days that tell as much as those it was taught on. That is one reason to tell S and E apart, which is done afterwards, by expectation and maximisation over the places of the two days.

**S and E**, with D as it is. In the quadratic approximation what day d says about its own place is exp(−½cᵀL_d c + h_dᵀc).

> **14.9b PROVED.** With V = (L + E⁻¹)⁻¹, a day says about who somebody *is* exp(−½sᵀJs + jᵀs), J = L − LVL, j = h − LVh. So s has the spread P = (S⁻¹ + Σ_d J_d)⁻¹ around m = PΣ_d j_d, and what the day brought has, around e = V(h − Lm), the spread V + VLPLV. The two lines of expectation and maximisation are S ← mean(P + mmᵀ), E ← mean(V + VLPLV + eeᵀ), and neither ever makes the evidence of all the days smaller.

*Proof.* The exponent in e, given s, is −½eᵀV⁻¹e + eᵀ(h − Ls); integrating it out leaves ½(h − Ls)ᵀV(h − Ls), which with −½sᵀLs + hᵀs is the first line. Given s, e has the mean V(h − Ls) and the spread V; average over s. That the evidence does not fall is true of every such algorithm. ∎ `train.py` (`apart`) has these lines. **MEASURED** (`apart.py`): given 30,000 pairs of days drawn from an S and an E that were known, it found the size of S again to 2 %, and E up to 11 % too wide in the 60 rounds it makes and up to 7 % in 200. It creeps. Nothing rests on those few per cent; whoever trains the next network can let it go on for longer.

**How much of S to believe.** What none of this protects from is learning the *training people* by heart: D has some nine thousand numbers for acts and 2,280 days to fit them with. Then S says how far apart *those* people lie, and not anybody else. So S has to be held against people D never saw. One number a question, out of five, was chosen on 225 walkers kept apart, and told on 60 others: all of S for the body and for goals, a quarter for people, a tenth for acts. For those 60, their second day foretold from the place alone that their first day left, in bits (`measured.foretold` in the network's file):

| | which way to go | jump | eye | thing looked at | act | goal | people |
|---|---|---|---|---|---|---|---|
| people in general | 1.1570 | 0.0552 | 1.9165 | 1.4623 | 0.0382 | 3.7283 | 1.8839 |
| with the place of day one | 1.1426 | 0.0520 | 1.8604 | 1.4609 | 0.0379 | 3.7246 | 1.8584 |
| (before rounding) | −1.2 % | −5.7 % | −2.9 % | −0.1 % | −1.0 % | −0.1 % | −1.4 % |

Nothing is worse with it. The same asked of the live loop, with S and E made larger and smaller together than the network has them, **MEASURED** (`wide`, 12 walkers on whom nothing was chosen; the second day asked of the point as the first day left it; bits less than people in general needed, a moment):

| S and E, times | body | eye | goals | people |
|---|---|---|---|---|
| 3 | 0.0154 | 0.0969 | 0.0009 | 0.030 |
| 1 | 0.0146 | 0.0964 | 0.0021 | 0.036 |
| 0.3 | 0.0125 | 0.0920 | 0.0010 | 0.029 |
| 0 | 0.0032 | 0.0137 | 0.0000 | 0.008 |

Three times too much or too little costs little. The last row is the half without a last dimension alone, at its present pace. One warning: at three times too much, a point that goes on learning on the second day becomes *worse* than people in general about people (−0.012), because there are only a few such moments a day and each is believed too much.

### One place or four

A first version had one place for all questions. Then what the feet had taught moved what was said of goals and of people, by ties between questions that 240 walkers cannot show and that were chance. **MEASURED** (`ways --what one`): under a network taught one set of ways for all questions, 8 walkers not trained on, the second day asked of the point as the first day left it; bits less than people in general needed, a moment:

| | body | eye | goals | people |
|---|---|---|---|---|
| a place for each question | 0.0232 | 0.0533 | +0.0023 | +0.030 |
| one place for all | 0.0221 | 0.0525 | −0.0503 | −0.037 |
| no place | 0.0027 | 0.0122 | +0.0009 | +0.007 |

One place says as much about the feet and the eye, and something false about goals and about people.

### How fast the other half may go

The free half is a Gaussian process of its own, with `free` = 0.02 for how far people lie apart in a leaning that no way foretells.

> **14.10 PROVED.** For somebody of whom nothing is known, Bayes' rule moves a leaning by τ · free · ε at a look, and by less later. For the body that is 0.002 ε a tick.

The rates in use were 0.05 for who somebody is and 0.01 for today, set before there was a learned half, when the free half had to do everything. Now they are 0.002 and 0.004 (today is taken to lie 0.04 a leaning apart). The first was 25 times too fast: it took the accidents of a day for the person (6.4), and it took a good part of what belongs to c as well. **MEASURED** (`rates`, 12 walkers on whom nothing was chosen; the second day asked of the point as the first day left it; bits less than people in general needed, a moment):

| the rates | body | eye | goals |
|---|---|---|---|
| as they are now | 0.0146 | 0.0964 | +0.0021 |
| a fifth of that | 0.0140 | 0.0958 | +0.0025 |
| five times that | 0.0154 | 0.0954 | −0.0012 |
| as they were before | 0.0080 | 0.0478 | −0.0065 |

So the pace may be off by five either way and hardly anything changes: this half adds little here (2). At the old one it spoiled what the other half knew, half of it for the eye.

### What it costs not to know somebody

> **14.11 PROVED.** Forecasting with the whole posterior (not its mean), prior N(0, S), for any sequence and any c*:
> Σ_t L_t ≤ Σ_t L_t(c*) + ½c*ᵀS⁻¹c* + ½ log det(I + S Σ_t H̄_t), H̄_t = ½ Σ_y D(z_t)ᵀδ_yδ_yᵀD(z_t).

*Proof.* The whole forecast's loss is −log ∫ e^{−ΣL_t(c)} dN(c), at most E_q ΣL_t(c) + KL(q ‖ N(0, S)) for any q. Take q = N(c*, C). L_t(c) ≤ L_t(c*) + slope·(c − c*) + ½(c − c*)ᵀH̄_t(c − c*), because diag p − ppᵀ ≤ ½I (Gershgorin); the slope averages out. With C = (S⁻¹ + ΣH̄_t)⁻¹ the rest is the claim. ∎

(Theorem 2.2 of Kakade and Ng 2004, for several answers and a prior with a shape.) So somebody who lies as far out as people do costs a few dozen nats once, plus half a logarithm a way, where the free half's price (6.2) is ‖U‖²/2η. That is why minutes say much. The code uses the mean of an approximate posterior; for it this is a reason and not a bound.

### What can go wrong

(a) *S is from invented walkers.* If real people differ along other ways, the place is sure of the wrong thing, and only the free half can follow, slowly. It must be learned again from people who allow it, and T3 decides. (b) A person who changes within a day is taken for noise. (c) A day is taken to bring something new each time, like a throw of dice: somebody who is another person at weekends is not foreseen. (d) How much a tick tells (τ) was reasoned and checked, not learned, and it is one number for everybody.

## 15. All claims, and what was wrong

### Wrong in the code, found while checking, and put right on 20 December 2026

| What | What it did | Where |
|---|---|---|
| The free half learned 25 times as fast as Bayes' rule for what it is now (the body; 1.2 times for acts, 7 for goals, 2.5 for people) | On a second day it was worse than people in general about somebody's eye | 14.10, 6.4 |
| What a day brings was taken for the person | Goals a second day were foretold worse than without any place | 14.6 |
| T4 was asked of a point that went on learning | It passed with a stranger's first day | 9 |
| On the second day of the test on ten friends, what an *echo* had walked with somebody's body was read as that person's own | The echo walks as their point says, so the point would have known itself again, and T3 could have passed on nothing | 9 |
| The echo drew what its body does with the answer to another question: how far it comes in the second. And whoever only went on turned by the same angle again | It stopped an eighth as often as its person would at the same moment, and walked 80 % of the time where they walk 38 | 10.2 |
| When the room was full, whoever held least left: the newest, always | From the ninth minute on nothing new was learned of a new kind of moment | 5.3 |
| In the trainer, how sure a place is came from what happened and not from what the guess expects | Acts looked worse with a place than without; with rare questions places went to infinity | 14.4 |
| One place for all questions | What the feet had taught moved what was said of goals and people | 14, one or four |
| The claim "it knows you" went by a bound made for one look | Wrong at some moment in up to three evenings of ten | 9 |
| No other point was there to be beaten, and the page would have said it had been | The third comparison was the first one again | 9 |
| Directions with evidence were counted against a spread of 1 where it is 0.02 | 52 said, 34 there | 7 |
| A place read again by another network came back surer than it was | One minute of play as 45 of 48 ways known | 14 |
| After an act began, the curvature was that of "nothing began" | Acts counted as telling a hundredth of what they tell | 14.4, 14.5 |
| What a point's fingerprint (its hash) was made of changed when it was saved | T8 could fail, or pass, for no reason | test |

### In the owner's instruction

| Where | What it says | What is so |
|---|---|---|
| 7.2, 8.3 | a tick without a change counts 0.6, e = w(1[y] − p) | Then the chances come to rest wrong (4.1). With the weight inside the guess they are right, and the weight changes next to nothing (4.2, 4.3) |
| 8.1, 8.3 | the gain is asked at moments of change | Asked plainly, that rewards whoever cries change. *Which* change it was, given one, is proper (9) |
| 8.4 | the loss need not fall every minute | Right, and to be kept |
| 9.3 | stay with the old network where the new one does worse on somebody's last visit | Right, if the old one is asked afresh as well. The point it has made already has been through that visit and would win by remembering it (C128) |
| 11.4, 11.5 | γ = 0.99, and no reward for speed or for how many things are done | The two do not go together: a discount pays for speed. The echo learned to hurry, and reached up to 2.3 times as many goals in an hour. Where one goal is one story, γ = 1 is right (11) |
| 12.1 | a villager is a random draw from H | It is a random function as smooth as H's, and not in H (13.1). Nobody could tell |
| 14 | KL at most 0.01 on 1,000 moments | The code promises it on average. At each of them it held on the six walkers measured, and nothing makes it hold (12) |
| 14 | a compiled point holds no moment | Right, and little can be read of them. But whose it is can be found: by the place in it alone, for 28 of 40 (12) |
| 16, phases 4 and 5 | a new shared network from the ten friends' days | Only after T3 and T4 have been counted, or they are tested with a network that has seen them |
| 17 | T3 by luck 0.0016 | 0.0037 when ten names are handed round (9.2). The rule stays |
| 17 | T4 at change moments, positive for nine of ten | Has to be asked of the point as the first day left it, and set beside the other nine people's points (9) |
| 17 | T6: attribution falls by at most ten points | Judged on one number without its interval. With 72 echoes a fall of ten points, and a halving of the seconds, are both within luck. It takes six times the hours and five times the echoes. The second exam had both (11) |
| 21 [7] | a rate that falls with each support's visits | Not in that paper. A choice made here |
| 21 [13] | what is done after taking the body back counts twice | Not in that paper. A choice made here |

### Not shown, and to be said wherever it matters

- That real people differ as invented walkers do, along these ways or by this much (14, *What can go wrong*).
- That the point knows anybody real (T3), or foretells them better than others' points do (T4).
- That the half without a last dimension is needed. On these walkers it added nothing: 8.0 of ten with it, 8.1 without (2).
- That the code as it is, merging and forgetting, keeps any bound against the best point (6).
- That a whole walk of the echo keeps its person's statistics, beyond a moment held still. What was measured is a weak likeness, on invented people (10).
- That an echo can get better and stay as much itself. In two exams no leash gave both, and where the seconds fell the likeness did too (11).
- That "not me", which pushes with a constant force however rare the thing has become, stops at the right place. It should push by p/(1 − p) instead, or stop when the thing is as rare as they want it.
- That play says anything about work.

## 16. To measure again

The walks that were read for this are not in the repository (4.6 GB). They come out of it again, to the byte, at the commit they were made with, `422ad93` (tried for four days of two walkers). From the top of the repository:

```
git worktree add ../then 422ad93 && ln -s "$PWD/node_modules" ../then/node_modules
(cd ../then/packages/sim && node --import tsx scripts/walk.ts /tmp/walks --people 300)     300 walkers, two days each; every fifth is kept apart
cd packages/brain
node --import tsx scripts/math/<name>.ts --records /tmp/walks --cores 3                    one of the scripts named here; measured.json says with what else each was started
node --import tsx scripts/study.ts --records /tmp/walks --keep /tmp/study --people 60 --cores 3     writes docs/paper/numbers.json
cd ../.. && python3 docs/paper/figures.py && node docs/paper/typeset.mjs --with-gaps                the paper
```

The village has changed since. The villagers live by the network now, and whoever comes at a body goes round it in good time. So a walk made with the newest code is another walk, and its numbers will differ a little. What an echo did (`alike`, `exam`, `exam2`) belongs to the village as it was on the morning of 20 December 2026.

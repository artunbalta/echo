<!-- DARS 2027, the 3rd International Conference on Decision Analysis, Risk Analysis, and Security: abstract
only, at most 250 words, in English, double-blind (no names, affiliations or links). -->

# One look beats the persona: what can be known about a decision maker's next choice, and how fast

Language-model 'digital twins' are increasingly proposed as stand-ins for decision makers, to forecast
choices and elicit preferences, and are judged against people's agreement with their own earlier answers, the
presumed ceiling. Splitting a single choice into what the crowd does, what a persona (self-descriptions and
behaviour elsewhere) predicts, the person's own stable tendency in that situation, and chance, we derive in
closed form how well any source of information can predict an individual's next decision. Copying a person's
earlier choice is worse than predicting the population average whenever the choice is less than half stable.
Shrinking it towards the crowd gives an 'echo' that beats people's agreement with themselves and approaches
the knowable ceiling as observations accumulate. Four public datasets bear this out. On the Twin-2K-500
benchmark ({{f:t1.people:,d}} people), predicting the population median beats all {{f:t1.llm.specs:d}}
released twins, while one earlier answer to the same question tells people apart about three times better
than a 500-question persona (r = {{f:t1.again.r:.2f}} versus {{f:t1.persona.r:.2f}}). In incentivized risk
taking, people's earlier lottery choices predict their later ones worse than the population average, risk
questionnaires barely predict behaviour, and the echo beats copying on {{f:t2.echo_beats_copy:d}} of
{{f:t2.tasks:d}} tasks; the same laws hold across {{f:t3.deeds.n:d}} behavioural measures. Among
{{f:t4.people:mln}} browser identifiers in the Moral Machine, how fast people become predictable is largely
forecast from reliability estimated on pairs of visits. For AI decision support, what reveals an individual
is the same decision observed again, not a richer persona.

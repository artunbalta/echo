# Ethics note: the village's everyday moments (for the ethics application)

*Text for the study's ethics application. It describes what participants meet besides the six registered
encounters. It covers which moments involve mild deception, what is recorded, and how participants are
debriefed and can withdraw. The full list of moments, with the published study behind each, is in
`docs/world-design/village-experiments.md`.*

## What participants meet

During each 25-minute visit to the pilot village, participants walk through a small coastal village drawn
in a browser. Besides the six registered encounters, everyday moments happen near them nearly all the
time. They come in three kinds:

- **Something happening a few steps ahead.** For example, an old man who has slipped, children playing
  with a ball, fishers arguing about which boat is longer, or someone telling a folk tale.
- **Someone walking by.** They greet the participant, ask the way, or bump into them and grumble.
- **Something lying by the path.** For example, a purse in the grass, a stall of honey with nobody
  minding it, or a gate left open.

There are thirty such moments. Each one recreates the setting of a published experiment in social
psychology or behavioural economics: bystander helping, conformity, honesty, courtesy, keeping a promise,
curiosity. Where the original experiment compared two conditions (two onlookers or none, two coins or
nine), the moment does the same. Each participant meets the conditions in turn.

Participants can respond to a moment by pressing a key for one of one to three short actions, such as
"Help him to his feet" or "Set it on the wall for whoever lost it". They can also ignore it and walk on.
No moment is presented as a task, and the game never asks for a response. There is no score, no reward
and no penalty, and walking past is always a normal outcome.

## Mild deception

Participants are not told during their visits that these moments are experiments. This is necessary,
because labelling them would change behaviour. A few moments also involve a small fictional
misunderstanding:

- a fishwife hands over a basket of fish meant for someone else, taking the participant for that person;
- in a children's knucklebone game, the participant alone sees how the bone fell, and may report it
  truthfully or not;
- a purse with coins lies by the path, and the participant may leave it for its owner or take from it;
- an unattended honey stall asks passers-by to take one jar each.

Nothing real is at stake: the coins, fish and honey exist only in the game, and nobody real is harmed or
cheated. The deception is limited to not announcing the purpose of everyday scenes, as in the field
studies these moments are based on. It is fully explained in the debrief.

## Emotional content

The moments are deliberately mild. A few show someone in mild difficulty:

- an old man who has slipped;
- a young woman sitting alone and crying;
- a man lying on the path at night, with either a walking stick or a bottle beside him (Piliavin's study);
- older boys teasing a younger one about a torn kite.

There is no violence, no injury shown, no sexual content and no content about real people. Every such
scene resolves on its own within about a minute, whatever the participant does.

## What is recorded, and where

For each moment a participant **saw**, one research record is stored. A moment counts as seen when it was
within 12 metres and in front of the participant's view for at least one second. The record holds:

- which moment it was;
- which condition the participant met;
- how long it was in view;
- how close the participant came;
- what they did: the action chosen, walking past, or nothing.

The record is keyed to the participant's random study identifier and nickname, never to a name or email.
It is stored in the study's database table `pilot_moments`.

- **Who can read it:** only the study's own server and the researcher's export can read it. It is never
  shown to other participants.
- **Echo:** it is not used to train the participant's echo.
- **Actions:** actions taken on moments are also recorded as ordinary game events, which do train the
  echo, exactly as the registered encounters do.

## Debrief

After a participant's last visit, the debrief page ("who knew you best") explains that the village's
everyday moments were small experiments from psychology. It says that some scenes took them for someone
they were not, and that nothing was right or wrong or a test they could fail. The text is in English and
Turkish.

## Withdrawal and erasure

A participant can erase themselves at any time from the game's settings. Erasure deletes every moment
record and every game event of theirs, along with everything else of theirs in the study (their
nickname, answers, ratings given and received). Moment records are kept for the duration of the study
and are not swept by the game's ordinary retention rules.

## Separation from the registered study

The moments are kept apart from the six registered encounters:

- none uses the same measurement labels;
- none begins while one of the six is nearby;
- moments that may raise generosity, such as awe-inspiring scenes, are held back until the six are
  over.

The registered analysis is unchanged. The moments are analysed only as secondary, exploratory estimates,
as stated in the preregistration (RQ6–RQ8).

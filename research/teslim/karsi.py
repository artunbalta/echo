"""Counts on which working day each delivery of a plan is finished.

Reads a list of plans (JSON), lives each one through day by day, and writes for every plan the
day its deliveries and jobs were finished and what every hand did on which day.

The clock is SimPy's, and one unit of it is one working day. Day n begins at time n, when jobs that
have become ready join the queue; the queue is served at n + 0.5, so everybody is in it by then.
Every job is a process of its own: it waits for the jobs before it, then queues, waits or is simply
done. Nothing is random: the same plan always gives the same days.

Usage: python karsi.py planlar.json cevap.json
"""
import json
import sys
from bisect import bisect_left
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

import simpy

LAST_DAY = 260           # a job not finished by this working day is never finished
NINE, MIDNIGHT = 540, 1440


def working_days(plan):
    """The calendar days that are counted: the first one in the list is working day 1."""
    weekend = plan.get("weekend", [0, 6])
    holidays = set(plan.get("holidays", []))
    day, found = date.fromisoformat(plan["start"]), []
    while len(found) < LAST_DAY:
        if weekday(day) not in weekend and day.isoformat() not in holidays:
            found.append(day)
        day += timedelta(days=1)
    return found


def weekday(day):
    return day.isoweekday() % 7     # Sunday is 0


def union(stretches):
    """The same time as a sorted list of stretches that neither overlap nor touch."""
    joined = []
    for start, end in sorted(s for s in stretches if s[0] < s[1]):
        if joined and start <= joined[-1][1]:
            joined[-1][1] = max(joined[-1][1], end)
        else:
            joined.append([start, end])
    return joined


def free_stretches(hand, day):
    """When this hand can work on this calendar day, as a sorted list of [from, till]."""
    if weekday(day) in hand.get("off", []):
        return []
    timed, lost, iso = [], 0, day.isoformat()
    for away in hand.get("shut", []):
        if not away["day"] <= iso <= away.get("to", away["day"]):
            continue
        if "from" in away:
            timed.append([away["from"], away["till"]])
        elif "min" in away:
            lost += away["min"]
        else:
            return []
    closed = union(timed)
    if hand.get("open"):
        clock, end = hand["open"]
        minutes = hand["min"] - lost
    else:
        clock, end = NINE, MIDNIGHT
        minutes = hand["min"] - lost - sum(b - a for a, b in closed)
    free = []
    for shut_from, shut_till in closed + [[end, end]]:      # lay the minutes out between the closed times
        length = min(minutes, min(shut_from, end) - clock)
        if length > 0:
            free.append([clock, clock + length])
            minutes -= length
        clock = max(clock, shut_till)
    return free


def common(one, other):
    """The time that is in both lists of stretches."""
    both = ([max(a, c), min(b, d)] for a, b in one for c, d in other)
    return sorted(s for s in both if s[0] < s[1])


def without(free, start, end):
    """The stretches that are left once start..end is taken out of them."""
    return [s for a, b in free for s in ([a, min(b, start)], [max(a, end), b]) if s[0] < s[1]]


class Course:
    """One plan, being lived through."""

    def __init__(self, plan):
        self.env = simpy.Environment()
        self.days = working_days(plan)
        self.hands = {h["id"]: h for h in plan["hands"]}
        self.jobs = {j["id"]: j for j in plan["jobs"] if not j.get("off")}
        self.done = {name: self.env.event() for name in self.jobs}      # each will carry its day
        self.need = {name: j["min"] for name, j in self.jobs.items()}
        self.queue = []                                                 # (place in the queue, job)
        self.used = {name: [] for name in self.hands}
        for job in self.jobs.values():
            self.env.process(self.live(job))
        self.env.process(self.serve())
        self.env.run(until=LAST_DAY + 1)

    def live(self, job):
        """One job, from waiting for the others to joining the queue."""
        before = [self.done[a] for a in job.get("after", []) if a in self.jobs]
        yield self.env.all_of(before)
        last = max((event.value for event in before), default=0)
        if job["min"] == 0 and not job.get("wait"):
            self.done[job["id"]].succeed(last)
            return
        ready = last + 1
        if "from" in job:
            ready = max(ready, bisect_left(self.days, date.fromisoformat(job["from"])) + 1)
        yield self.env.timeout(ready - self.env.now)
        if job.get("wait"):
            yield self.env.timeout(job["wait"] - 1)
            self.done[job["id"]].succeed(int(self.env.now))
        else:
            place = (job.get("rank", 5), job.get("due", "9999-99-99"), ready, job.get("at", 0), job["id"])
            self.queue.append((place, job))

    def serve(self):
        """Every day, once the ready jobs are in the queue, go down it."""
        yield self.env.timeout(1.5)
        while True:
            today = int(self.env.now)
            self.free = {name: free_stretches(h, self.days[today - 1]) for name, h in self.hands.items()}
            self.left = {name: sum(b - a for a, b in free) for name, free in self.free.items()}
            self.given = defaultdict(int)                               # (hand, delivery) -> minutes today
            for _, job in sorted(self.queue, key=lambda entry: entry[0]):
                in_one_go = job.get("whole") or len(job["hands"]) > 1
                (self.work_in_one_go if in_one_go else self.work_a_part)(job, today)
            self.queue = [entry for entry in self.queue if self.need[entry[1]["id"]] > 0]
            yield self.env.timeout(1)

    def purses(self, name):
        """Whose minutes are spent when this hand works: its own, its team's, that team's team's."""
        while name:
            yield name
            name = self.hands[name].get("in")

    def share_left(self, name, deal):
        return self.hands[name].get("share", {}).get(deal, float("inf")) - self.given[name, deal]

    def work_in_one_go(self, job, today):
        """All of the job in one stretch that is free for all its hands, or nothing today."""
        minutes = self.need[job["id"]]
        spent = Counter(purse for name in job["hands"] for purse in self.purses(name))
        if (any(self.left[purse] < times * minutes for purse, times in spent.items())
                or any(self.share_left(name, job["deal"]) < minutes for name in job["hands"])):
            return
        together = [[0, MIDNIGHT]]
        for name in job["hands"]:
            together = common(together, self.free[name])
        start = next((a for a, b in together if b - a >= minutes), None)
        if start is not None:
            for name in job["hands"]:
                self.free[name] = without(self.free[name], start, start + minutes)
            self.spend(job, minutes, today)

    def work_a_part(self, job, today):
        """As much of the job as its one hand still can today, from its earliest free time on."""
        name, = job["hands"]
        minutes = min(self.need[job["id"]], self.share_left(name, job["deal"]),
                      *(self.left[purse] for purse in self.purses(name)))
        if minutes <= 0:
            return
        to_place = minutes
        while to_place:
            start, end = self.free[name][0]
            end = min(end, start + to_place)
            self.free[name] = without(self.free[name], start, end)
            to_place -= end - start
        self.spend(job, minutes, today)

    def spend(self, job, minutes, today):
        """Write down that every hand of the job gave it this many minutes today."""
        for name in job["hands"]:
            for purse in self.purses(name):
                self.left[purse] -= minutes
            self.given[name, job["deal"]] += minutes
            self.used[name].append([today, job["id"], minutes])
        self.need[job["id"]] -= minutes
        if self.need[job["id"]] == 0:
            self.done[job["id"]].succeed(today)


def count(plan):
    lived = Course(plan)
    jobs = {name: event.value if event.triggered else None for name, event in lived.done.items()}
    deals = {}
    for deal in dict.fromkeys(j["deal"] for j in plan["jobs"]):
        days = [jobs[j["id"]] for j in plan["jobs"] if j["deal"] == deal and j["id"] in jobs]
        deals[deal] = max(days) if days and None not in days else None
    return {"deals": deals, "jobs": jobs, "used": {name: sorted(did) for name, did in lived.used.items()}}


if __name__ == "__main__":
    plans = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    Path(sys.argv[2]).write_text(json.dumps([count(plan) for plan in plans]), encoding="utf-8")

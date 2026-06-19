# Slack (Marginalia workspace), invented day

---
id: slack-01
source: slack
from: Priya
channel: "#support"
time: 07:42
---
Heads up, a beta user (handle @bramblewrites, been with us since the first 100) posted in the
Discord that her last three writing sessions did not autosave and she lost about 2,000 words.
She is upset and other people are chiming in saying they have seen the autosave spinner hang
too. I can reproduce it on the staging build. This feels bigger than one user. Flagging to you
and Nadia.

---
id: slack-02
source: slack
from: Nadia
channel: "#eng"
time: 08:05
---
Confirmed the autosave bug. The debounce timer is not firing when the tab loses focus, so a
save queued right before someone switches away never lands. I have a fix in a branch, it is
small. Question for you: do we hotfix to prod today and skip the normal review window, or hold
it for tomorrow's release train? Your call on the risk.

---
id: slack-03
source: slack
from: Theo
channel: "#design"
time: 08:30
---
The new focus-mode mockups are ready for your eyes whenever. No rush, nothing ships this week.

---
id: slack-04
source: slack
from: Priya
channel: "#community"
time: 09:10
---
The Discord thing between @inkwellmoot and @serif_and_sans is getting worse. They are two of
our most active members and they are now arguing in the main channel about whether we are
"selling out" by adding the import feature. It is starting to make other people uncomfortable.
I can keep moderating but I think a word from you about where we actually stand would cool it
down faster than me playing referee.

---
id: slack-05
source: slack
from: Devon
channel: "#marketing"
time: 09:20
---
Scheduled this week's newsletter to go out Thursday, same as always. Draft is in the doc, I will
send unless you say otherwise.

---
id: slack-06
source: slack
from: Nadia
channel: "#eng"
time: 09:55
---
CI is green on main. Nothing on fire besides the autosave thing.

---
id: slack-07
source: slack
from: Theo
channel: "#design"
time: 10:30
---
Reminder we have the weekly product sync at 2pm. I will run it if you are heads-down.

---
id: slack-08
source: slack
from: Priya
channel: "#support"
time: 11:15
---
Routine support ticket volume today, about a dozen, all the usual stuff (export questions, a
billing date question, one feature request for dark-mode-but-warmer). I am clearing them. The
warmer-dark-mode one is the third time someone has asked this month, want me to log it?

---
id: slack-08b
source: slack
from: Sam
channel: "#ops"
time: 11:40
---
I have the quarterly books closed and reconciled. Nothing unusual. I will email you the summary,
no action needed from you.

---
id: slack-09
source: slack
from: Devon
channel: "#marketing"
time: 12:05
---
A writer with a big newsletter (Margaret Lowe, "The Cabin Desk", about 40k subscribers) DM'd
our account asking if we would sponsor her next issue. Could be good reach for us. Out of my
budget authority though, so kicking it to you.

---
id: slack-10
source: slack
from: Nadia
channel: "#eng"
time: 13:20
---
Also, our error-tracking vendor emailed that they are sunsetting the free tier we are on at the
end of the month. We would jump to 49 a month or migrate. Not urgent today but it is a decision
that needs you eventually.

---
id: slack-11
source: slack
from: Priya
channel: "#community"
time: 14:50
---
Long-time subscriber Eleanor (Eleanor V., one of our first paying users, very public fan) emailed
support saying she is cancelling because we removed the typewriter-sound setting in the last
release. She is sad about it, not angry. This one feels like it wants a human, not a macro. I did
not want to send her a templated reply, passing to you.

---
id: slack-12
source: slack
from: Theo
channel: "#random"
time: 16:10
---
Someone left us a really nice review on the app store today, screenshotting it here because it
made my afternoon. No action, just a good one.

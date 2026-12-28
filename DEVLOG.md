# Devlog

Written on 28 December 2026, looking back. I did not keep this log while working. The AI agent collected the dates from my
messages and asked me questions; I answered them, and it corrected my English and sorted the answers by date.

## Written 28 December, looking back at 6 December: choosing the project
- I wanted to make something useful for myself and to upgrade a system I was already building.
- Hosting: I first wanted to host the site on my own machine through port forwarding. The agent advised against it. I just
  wanted to feel secure and not expose my own network if there was a vulnerability, so I took a hosting platform.
- Framework: I let the agent choose, based on how well it was trained and how well it can write in that framework.
  It chose React with Vite.
- Hard part: I picked the architecture map, because mapping out any system from scratch is always the hard part.
- Decided against: originally I wanted a login and a registration form where you could only register if you knew about a hidden
  button and pasted in a one-time security code. Otherwise the website would give you an error 500. I decided that the hidden
  button was unnecessary and complicated, because the website's code would be in a public repository anyway. The login and the
  one-time code stayed: the registration page looks like an error 500, with a visible field for the code.

## Written 28 December, looking back at 7 to 26 December: the gap
- I missed the checkpoint. I was overwhelmed with other school projects, with work on the system itself (not the
  website), and with a hackathon.
- Stuck on: the repositories took me a while, even though they are pretty simple to set up, because I was burnt out from all
  the projects.
- What got me moving again on 23 December: I knew the professor expected something from me, so my motivation came back a bit.

## Written 28 December, looking back at 27 December: the site goes online
- I was excited that it worked, but it looked very bland and boring, like something from the 2000s. I asked the agent to rework
  the UI design so that it would look much more modern than a blank website with text.
- After the first redesign it looked like a proper website, but it was still very dull, with a monotone green background that I
  didn't like. I asked the agent to research different skills and UI design concepts and to redesign it again.
- I'm pretty happy with the result, although there are still improvements that could be made.
- The numbers on the pages: I knew what they were and where they came from, but they were meaningless even to me. There was no
  information for a person looking at them. I asked the agent for a proposal to turn them into something useful. It proposed
  to replace them with a description of each run, and I accepted.
- How the map behaves when new data comes in: it checks if the parts and arrows are the same. If only the statuses
  changed, the layout stays the same. If the parts changed, it computes a new layout. A part that hasn't changed stays where
  it was, and the new parts go around it.

## What I would do differently
- I would give the agent my thoughts and directions more clearly, and check if it understands where I am going with the
  design or architecture.
- An example: the first version of the website was very bland. I think the agent read in the instructions that the grading
  is based on the code and the functions, not on the visuals. I should have been clearer about what I wanted and expected.
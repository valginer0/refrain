# Refrain

Live: https://refrain.amplify.app · Video: https://youtu.be/_Pb0YfzaJis

The things you keep telling yourself. Give Refrain years of your own writing and it finds the thoughts you keep coming back to, in different words, across time.

- **It only quotes.** No text is generated.
- **Nothing leaves the device.** The model runs in the page, and no code here sends your writing anywhere. As a second lock, the page's security policy (`connect-src 'self'`) makes the browser refuse requests to any other site. The policy alone would still allow requests to Refrain's own host, so read `src/` to check all of Refrain's own code: it is about 500 lines. Workers don't obey a policy written in the page's HTML unless they are started from a blob, so `src/hire.ts` does that.
- **Costs nothing to run.** It is a static site on AWS Amplify.

## Run

    npm ci
    npm run dev      # or: npm run build && npm run preview
    npm test

## How it works

1. `src/engine.ts` splits writing into dated entries and keeps the sentences where the writer speaks about themselves.
2. Names are hidden, so sentences group by thought and not by who is in them.
3. `src/embedder.ts` turns each sentence into 384 numbers with all-MiniLM-L6-v2. Up to four copies run side by side, one sentence at a time, so the same text always gives the same result.
4. Sentences are ranked by how close they are to an inner thought ("I promised myself I would stop") and how far from routine ("I went to the office").
5. Close sentences from different months become a refrain. If a text yields few, the search loosens step by step. If it returns on the same calendar day in three or more years, it is marked as an anniversary.

## The examples

`scripts/pepys-text.py` turns Project Gutenberg book 4200 into dated entries. `scripts/build-example.ts` finds the refrains in any text or entries file and, given a name, saves them under `public/examples`. One refrain is left out of the Pepys page by hand, about women he pressed himself on. The rest are as found.

Credits: diary of Samuel Pepys and The Journal of a Disappointed Man by W. N. P. Barbellion (public domain), all-MiniLM-L6-v2 and Transformers.js (Apache 2.0), ONNX Runtime (MIT), IM Fell DW Pica and Schibsted Grotesk (SIL Open Font License). Full license texts: `public/THIRD-PARTY-LICENSES.txt`.

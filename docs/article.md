*An entry for the AWS Amplify your Ideas Competition. Category: Personal Expression. #personal-expression*

Try it: https://refrain.amplify.app

Watch it (97 seconds): https://youtu.be/_Pb0YfzaJis

On March 26, 1660, Samuel Pepys wrote in his diary that it was two years since a surgeon had cut out his bladder stone. He wrote it again on March 26, 1661. And in 1663, and in 1665.

We found this with a program that had not been told the date mattered. The program is called Refrain, and it looks for the things you keep telling yourself.

![Refrain showing Pepys writing about his operation on March 26 in four different years](https://raw.githubusercontent.com/valginer0/refrain/main/docs/images/march-26.png)

## Why it matters

People who keep a diary write the same thought for years without noticing. Searching won't show it, because you have to know what to search for, and you rarely use the same words twice. "I cannot give her up and yet I do not altogether wish to take her to my heart" and "I don't love her enough for marriage" share almost no words. The same man wrote both, eight months apart.

A diary is also the last thing you should upload to a stranger's server.

So Refrain reads for meaning, and it does the reading on your own device. You give it dated writing. It shows the thoughts that came back, each on its own timeline, and turns one into a poster made of your own sentences. It never writes a sentence itself. If you see it on the page, the writer wrote it.

You can try it on two real people: Pepys, who counts his money from £40 to £6,900, and W. N. P. Barbellion, a young naturalist who kept a journal until an illness ended it in 1917.

## How it works

The site is static and runs on AWS Amplify. A 23 MB language model, all-MiniLM-L6-v2, runs in the browser with WebAssembly and turns each sentence into 384 numbers. Sentences with similar meanings get similar numbers. Refrain groups the ones that return in different months.

On our test, four years of diary with a few sentences a month were read in one second. The first search took three seconds, model download included.

Nothing in the code sends your writing anywhere. As a second lock, the page's security policy makes the browser refuse requests to any other site. That leaves only Refrain's own address, which serves plain files and has no program behind it to receive a diary. The code is short and public, so you can check.

## The aha moment

The first version was a disappointment. We gave it 16,000 of Pepys's sentences and six of its ten strongest groups were just people and places: Coventry, Penn, White Hall. He mentions them constantly, so the model thought that was what the diary was about.

The fix was one line of thinking: replace every name with the word "someone" before comparing. The crowd disappeared and the man appeared. He was counting his money, swearing off wine and plays, and giving thanks every March 26.

A second step ranks sentences by how close they are to an inner thought, such as "I promised myself I would stop", and how far they are from routine, such as "I went to the office."

## A tip for builders

You can run a small model several times in parallel without special server headers. Browsers only allow multithreaded WebAssembly on pages served with two extra headers. We start several web workers instead, each with its own single-threaded copy. Two years of diary, 2,800 sentences, went from 50 seconds to under 25.

The second tip took us longer to see. Compressed models round their numbers to fit whatever batch they are given, so a sentence came out slightly differently depending on which sentences it was grouped with. We now send one sentence at a time, and the same sentence always gets the same numbers. In our test under Node it was just as fast: 2.4 seconds for 1,200 sentences, against 2.6 in batches of 32.

Start the workers one after another. When we started them together, each one downloaded the model at the same time, and Chrome failed the download. Let the first finish, and the rest find the file in the cache.

The most important tip came from a review of our own code. We had written that the browser's security policy stops the page from contacting other sites. That was true for the page and false for its workers, which are the part that reads the diary. A worker loaded from a file ignores a policy written in the page's HTML. We tested it: the page was blocked, and the workers were not. If you can't set response headers, start the worker from a small blob that imports the real file. It then inherits the page's policy. We checked this in Chromium, Firefox and WebKit, and a test request from a worker is now refused in all three.

## What we learned, and what we would do differently

We tested on a 1660s diary first, and that hid a problem. Barbellion's journal is shorter and more varied, and the first version found only two refrains in it. Now the search loosens step by step until it hears enough. We should have tested a second writer on the first day.

Then we tried a modern writer: an openly licensed blog kept from 1998 to 2014. Two rules had been written with old English in mind. They missed "I've always" and "I'm tired", and they took post titles for thoughts. With both fixed, Refrain found him promising to archive his old files again and again. A public blog is still a weaker match than a private diary, because most of its repeated thoughts are about hobbies.

Last, we made up a small diary with three worries hidden among trains, dinners and dentists. Refrain also proudly reported that the train was late again. Now a group has to lean more toward an inner thought than toward routine, and a late train is just a late train.

It works best with a year or more of writing in English. With a few pages it finds little, and the page says so.

## What it costs

$0 a month, on the Amplify Basic plan. There is no server, no database and no AI bill, because the model runs on the visitor's device.

The limit is traffic. A first search downloads about 39 MB, most of it the model and the code that runs it. Basic includes 100 GB a month, so there is room for roughly 2,500 first-time searchers. After that the site pauses until the next month. It doesn't send a bill. Looking at the two examples costs far less, because their results are already prepared.

## How it was built

Refrain was built by AI agents working for one person, using the AWS Amplify skill from the AWS Agent Toolkit. The skill gave the agents the rules for a new Amplify app: one small `amplify.jsonc` file with the install command, the build command and the output folder. From there, one command builds the site and puts it on a preview address, and the build took 9 seconds. We tested the preview first and moved it to production only when it was right. Two other AI models reviewed the code and this article before we published. One of them found the worker problem described above.

- Live site: https://refrain.amplify.app
- Code: https://github.com/valginer0/refrain
- Video: https://youtu.be/_Pb0YfzaJis
- License: MIT
- Proof of the Amplify skill: [the install output](https://github.com/valginer0/refrain/blob/main/docs/toolkit-install.txt), `Installed aws-amplify (v3) to Claude Code`

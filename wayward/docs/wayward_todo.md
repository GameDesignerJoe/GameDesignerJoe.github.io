Things to Fix or Do:
PRIORITY 1
- [ ] [NEEDS TESTING] There's some sort of buffer issue when on mobile for audio.
- [ ] I want to get the continuous talk feature online similar to how Claude handles their talking version of Claude. I like how you can just talk to it and it responds back. I don't have to click anything. We might want to test this first as an option to see how it interacts with the Do, Say, Direct, Continue, Retry, and Erase. But I have a hunch that it will drammatically improve the performance. 
- [ ] [NEEDS TESTING] Removed Cartesia entirely. ElevenLabs v3 is now the sole TTS provider. No more provider toggle, dual voice slots, or Cartesia API routes. Single voice picker in editor. Speed slider removed (was Cartesia-only).

PRIORITY 2
- [ ] Need to get some sort of server storage set up. I'm getting tired of remaking all the same scenarios over and over on different locations. 
- [ ] I want to look at setting up a shared companion list that exists outside of the specific scenario. This way, I can create some companions that I like and then just tell a scenario if I want to use an existing one or a new one. 
- [ ] Want to have direction and narrative description write out first before the vo potion. I want this to have a fade in row by row until it's done and then it gets to the audio portion of things. I think this will help hide the generation speed of the audio a bit and seem more seamless.
- [ ] I want to be able to select "Continue" and not have it interrupt what's already playing audio wise and also start cueing up the next bit of text and audio. 
- [ ] Would love to be able to start playing audio as soon as the start of the audio is generated, rather than waiting for the full line to be done. Not sure if that can be done, but that's what I'd want to figure out how to do.

PRIORITY 3
- [ ] [NEEDS TESTING] When I generation on the lower token settings, it'll often cut off mid-sentence. We need to make sure we're completing sentences. 
- [ ] [NEEDS TESTING] When I switch from Do or Say, it should leave the keyboard open.
- [ ] [NEEDS TESTING] I need to get better control of when audio plays. Feels like it should be really easy to stop playing it. 

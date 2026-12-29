# CerealBox Content Studio

A React, Express and MongoDB app that turns one content brief into ready-to-post social media content with an LLM.

1. **Brief:** brand, what you're promoting, audience, platform, goal, tone, language and the content types you want (post copy, image, short video).
2. **Ideas:** Gemini (or OpenAI) proposes six content ideas with a hook, angle, format and why each should work. You pick up to three.
3. **Content:** for each picked idea the studio writes the caption, hashtags and call to action, designs a social graphic, and writes a timed video script that it turns into a captioned vertical video in the browser.

Pictures come from a Gemini image model when `GEMINI_IMAGE_MODEL` is set (a paid Gemini feature). Without it, the studio designs the graphic from your brand colour. Videos are made in the browser from the script and the picture, so they cost nothing; they are silent, ready for a voiceover.

Everything is saved in MongoDB: projects, ideas, picks, edited content and generated pictures.

**Start with [DEPLOY.md](DEPLOY.md)** for local setup and MongoDB Atlas, Render and Vercel deployment. The workspace access key is required to enter the app.

# CerealBox AI Studio

React, Express and MongoDB workspace for ad campaign production and reporting. The database starts empty. Create your own campaign briefs and upload your own performance reports.

**Start with [DEPLOY.md](DEPLOY.md)** for Windows development and MongoDB Atlas, Render and Vercel deployment. The Express API and workspace access key are required to enter the app.

- Gemini (default) or OpenAI generates ideas and copy and saves completed output to its campaign.
- MongoDB persists campaigns, selected concepts, generated outputs, approved scripts, uploaded reporting rows and recommendation decisions.
- Static graphics, landing pages and storyboard video are composed in the browser from the campaign that you create. Exported files are downloaded locally. The video workflow produces a silent animatic.
- Toast summarizes uploaded reporting rows. Ads Agent calculates recommendations and records review decisions. It does not connect to or change an ad account.

# Forge Training — meal photo analysis

Forge Training is hosted on GitHub Pages, which is a static website. It cannot keep a paid AI API key secret. **Do not put an OpenAI API key in GitHub, in the app or in a chat message.** The app ships with two photo workflows:

- **ChatGPT-assisted:** use Meal photo → Use ChatGPT & import estimate. Copy the prompt, attach your photo in ChatGPT, and paste the JSON reply into Forge Training. Review the food items before saving. This does not require a separate API integration; your normal ChatGPT account limits apply.
- **Automatic:** deploy the optional private Cloudflare Worker in `photo-worker/`, configure the two secrets, and connect its endpoint in the app. This sends a resized meal image and your optional portion note to your Worker and OpenAI when you tap Analyse. It does not send fitness or nutrition history.

## Automatic setup (one-time)

You need a Cloudflare account with Workers enabled, and an OpenAI API project with billing or credits enabled. OpenAI API use is separate from a ChatGPT subscription. Review the [model pricing](https://developers.openai.com/api/docs/pricing) and configure appropriate project limits/alerts first. The Worker uses `gpt-5.4-mini`, a vision-capable model with structured output. You are responsible for API usage and hosting charges.

1. Open [the OpenAI API key page](https://platform.openai.com/api-keys) and create a restricted key in a dedicated project. Allow the Responses endpoint; keep it secret.
2. Install [Node.js](https://nodejs.org/) on your computer, download/clone the Forge Training repository, and open a terminal in `photo-worker/`.
3. Run `npx wrangler login` to authenticate to your own Cloudflare account, then `npx wrangler deploy`. The deployment will print a HTTPS workers.dev URL. The Worker fails closed until both secrets are set.
4. Run `npx wrangler secret put OPENAI_API_KEY`. Paste the API key only into the secure terminal prompt.
5. On your iPhone, open Forge Training → Nutrition → Meal photo → Connect automatic analysis. Tap Generate a private token. Copy it. In the Worker terminal run `npx wrangler secret put MEAL_ACCESS_TOKEN` and paste that token into the secure prompt. Never reuse your API key as this token.
6. Enter the Worker's HTTPS URL followed by `/analyze` in Forge Training, and save the connection. The access token stays only on your device and is not included in Forge Training's backup. If you use a second device, configure it separately. Rotate your private token and API key if they are exposed.
7. Take a clear meal photo, optionally enter known weights or ingredients, then tap Analyse photo with AI. Review every recognised food and its estimated quantity/nutrients before adding the meal to your diary or the ingredients to a recipe.

The endpoint is restricted to the Forge Training GitHub Pages origin, requires the private token, rejects oversized requests, and includes a per-location request rate limit. The token is the authentication protection, not the origin header. The rate limit is approximate, not a hard financial cap. The Worker does not log or retain photos; access and retention at the AI provider are subject to its API policies. It sends `store:false` to the Responses API. The app downsizes and re-encodes the photo before sending it, removing original photo metadata. It stores only the food records you explicitly review and save; images and raw AI responses are not saved in the diary or backup.

## Limitations

Meal photographs do not reveal exact edible weight, preparation, hidden fats, sauces or ingredients. The model returns estimates, not measurements. Use actual food weights and packaging where possible, and correct mistaken food identification and quantities before saving. No food entries are saved automatically. An editable review, manual entry and searchable reference/label database remain available without a connected Worker. The ChatGPT-assisted workflow requires you to upload/share and paste the response; it is not a hidden background ChatGPT integration.

## Source documentation

- [OpenAI API quickstart](https://developers.openai.com/api/docs/quickstart)
- [Images and vision](https://developers.openai.com/api/docs/guides/images-vision)
- [Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
- [Cloudflare Workers secret configuration](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Cloudflare Workers rate-limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

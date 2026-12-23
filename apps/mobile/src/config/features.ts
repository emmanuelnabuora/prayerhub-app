// Features that exist in the code but are not ready for people to use yet.
// Flip one to true when what it depends on is in place.
export const features = {
  // Needs a real Anthropic API key on the backend (prayerhub-anthropic-api-key).
  assistant: false,
  // Needs an Android OAuth client ID for the Play signing key. The web client ID
  // used today is refused by Google when sign-in starts inside an Android app.
  googleSignIn: false,
};

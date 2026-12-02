// The tests never call the backend (fetch is replaced), but the client needs
// an address to build URLs.
process.env.EXPO_PUBLIC_API_URL ??= "https://api.example.test";

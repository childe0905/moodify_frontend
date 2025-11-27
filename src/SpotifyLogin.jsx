export default function SpotifyLogin() {
    const SPOTIFY_CLIENT_ID = "你的 Client ID (從 Dashboard 複製)";
    const REDIRECT_URI = "http://127.0.0.1:5173/callback";  
    const SCOPES = [
      "user-read-email",
      "user-read-private",
      "user-read-playback-state",
      "user-modify-playback-state",
      "streaming"
    ].join(" ");
  
    function loginSpotify() {
      const url = `https://accounts.spotify.com/authorize` +
        `?response_type=code` +
        `&client_id=${SPOTIFY_CLIENT_ID}` +
        `&scope=${encodeURIComponent(SCOPES)}` +
        `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}`;
  
      window.location.href = url;
    }
  
    return (
      <button
        onClick={loginSpotify}
        style={{
          padding: "12px 20px",
          borderRadius: "8px",
          background: "#1db954",
          color: "white",
          fontSize: "16px",
          fontWeight: "bold",
          cursor: "pointer",
        }}
      >
        Login with Spotify 🎧
      </button>
    );
  }
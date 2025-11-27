import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

export default function Callback() {
  const [params] = useSearchParams();
  const code = params.get("code");

  useEffect(() => {
    if (code) {
      console.log("Authorization code:", code);

      // TODO: 送到 Flask 換 token
      // fetch("http://127.0.0.1:5000/spotify/callback", ...)
    }
  }, [code]);

  return <h1>Spotify Authorizing...</h1>;
}
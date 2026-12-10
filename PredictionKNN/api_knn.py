"""API HTTP locale, sans framework, pour le moteur KNN partage."""

import argparse
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

from knn_core import (KNNValidationError, PreparedData, build_sklearn_model,
                      demo_data, load_csv_file, predict_manual, predict_sklearn,
                      prepare_data, standardize_data, validate_observation)


def configured_data(args: argparse.Namespace) -> PreparedData:
    if not args.csv:
        return demo_data()
    columns, rows = load_csv_file(args.csv)
    if not args.target or not args.features:
        raise KNNValidationError("Avec --csv, indiquez aussi --target et --features.")
    features = [name.strip() for name in args.features.split(",") if name.strip()]
    return prepare_data(rows, columns, args.target, features)


def make_handler(data: PreparedData, k: int, standardize: bool = False, metric: str = "euclidean"):
    # Le scaler est ajuste une seule fois sur les observations configurees, puis
    # le point recu est transforme avant les deux predictions de la meme facon.
    scaler = None
    model_data = data
    if standardize:
        _, _, scaler = standardize_data(data, data.X[0])
        scaled_x = scaler.transform(data.X).tolist()
        model_data = PreparedData(data.feature_names.copy(), data.target_name, scaled_x, data.y.copy())
    model = build_sklearn_model(model_data, k, metric)
    class Handler(BaseHTTPRequestHandler):
        def _send_json(self, status: int, payload: dict):
            encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status); self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(encoded))); self.end_headers(); self.wfile.write(encoded)

        def do_POST(self):
            if self.path not in ("/api/predire/manuelle", "/api/predire/sklearn"):
                self._send_json(404, {"erreur": "Route inconnue."}); return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0: raise KNNValidationError("Le corps JSON est obligatoire.")
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                if not isinstance(body, dict): raise KNNValidationError("Le corps JSON doit etre un objet.")
                missing = [name for name in data.feature_names if name not in body]
                extra = [name for name in body if name not in data.feature_names]
                if missing or extra: raise KNNValidationError(f"Champs attendus exactement : {', '.join(data.feature_names)}.")
                values = [body[name] for name in data.feature_names]
                if scaler is not None:
                    values = scaler.transform([validate_observation(values, len(data.feature_names))])[0].tolist()
                if self.path.endswith("manuelle"):
                    prediction, _, _ = predict_manual(model_data, values, k, metric)
                    method = "manual"
                else:
                    prediction = predict_sklearn(model_data, values, k, model, metric)
                    method = "scikit-learn"
                self._send_json(200, {
                    "classe": prediction,
                    "methode": method,
                    "features": data.feature_names,
                    "k": k,
                    "metrique": metric,
                    "standardisation": standardize,
                })
            except (json.JSONDecodeError, UnicodeDecodeError, KNNValidationError, ValueError) as error:
                self._send_json(400, {"erreur": str(error)})

        def log_message(self, format, *args):
            print("API - " + format % args)
    return Handler


def main():
    parser = argparse.ArgumentParser(description="API KNN locale")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--csv", help="CSV optionnel deja choisi par la personne qui lance le serveur")
    parser.add_argument("--target", help="Colonne cible si --csv est utilise")
    parser.add_argument("--features", help="Caracteristiques separees par des virgules si --csv est utilise")
    parser.add_argument("--k", type=int, default=3)
    parser.add_argument("--standardize", action="store_true", help="Applique StandardScaler aux donnees et aux requetes")
    parser.add_argument("--metric", choices=("euclidean", "manhattan"), default="euclidean")
    args = parser.parse_args()
    data = configured_data(args)
    server = HTTPServer(("127.0.0.1", args.port), make_handler(data, args.k, args.standardize, args.metric))
    print(f"API KNN sur http://127.0.0.1:{args.port} (Ctrl+C pour arreter)")
    try: server.serve_forever()
    except KeyboardInterrupt: print("\nServeur arrete.")
    finally: server.server_close()


if __name__ == "__main__": main()

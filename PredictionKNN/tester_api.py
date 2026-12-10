"""Client de test independant utilisant uniquement http.client."""

import argparse
import http.client
import json


def call_api(port: int, route: str, payload: dict) -> tuple[int, dict]:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        connection.request("POST", route, body=json.dumps(payload), headers={"Content-Type": "application/json"})
        response = connection.getresponse()
        return response.status, json.loads(response.read().decode("utf-8"))
    finally:
        connection.close()


def main():
    parser = argparse.ArgumentParser(description="Teste les deux routes de l'API KNN")
    parser.add_argument("--poids", type=float, default=57)
    parser.add_argument("--taille", type=float, default=170)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--values", help="JSON generique, par ex. '{\"age\": 30, \"salaire\": 4000}'")
    args = parser.parse_args()
    try:
        payload = json.loads(args.values) if args.values else {"poids": args.poids, "taille": args.taille}
        manual_status, manual = call_api(args.port, "/api/predire/manuelle", payload)
        sklearn_status, sklearn = call_api(args.port, "/api/predire/sklearn", payload)
    except ConnectionRefusedError:
        print(f"Serveur introuvable. Lancez d'abord : python api_knn.py --port {args.port}"); return
    except (json.JSONDecodeError, OSError) as error:
        print(f"Erreur de communication : {error}"); return
    print("KNN manuel :", manual.get("classe", manual))
    print("KNN Scikit-learn :", sklearn.get("classe", sklearn))
    if manual_status == sklearn_status == 200:
        print("Comparaison :", "resultats identiques" if manual["classe"] == sklearn["classe"] else "resultats differents")
    else: print("Une route a retourne une erreur.")


if __name__ == "__main__": main()

from pymongo import MongoClient

client = MongoClient("mongodb://localhost:27017")

db = client["vehicle_ai"]

users = db["users"]
reports = db["reports"]
vehicles = db["vehicles"]
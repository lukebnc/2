from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import random
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
SECRET_KEY = os.environ.get('JWT_SECRET', 'solo-leveling-secret-key-2024')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ============== MODELS ==============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    hunter_name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfile(BaseModel):
    id: str
    email: str
    hunter_name: str
    level: int
    experience: int
    exp_to_next: int
    rank: str
    gold: int
    title: str
    stats: dict
    guild_id: Optional[str] = None
    achievements: List[str] = []
    created_at: str

class QuestModel(BaseModel):
    id: str
    name: str
    description: str
    quest_type: str  # daily, special, punishment
    exercises: List[dict]
    exp_reward: int
    gold_reward: int
    time_limit_hours: int
    difficulty: str
    is_completed: bool = False
    deadline: Optional[str] = None

class CompleteQuest(BaseModel):
    quest_id: str

class GuildCreate(BaseModel):
    name: str
    description: str

class GuildJoin(BaseModel):
    guild_id: str

class ShopPurchase(BaseModel):
    item_id: str

class StatUpgrade(BaseModel):
    stat_name: str  # strength, endurance, agility, vitality
    points: int = 1

# ============== HELPERS ==============

def clean_mongo_doc(doc):
    """Remove ObjectId fields from MongoDB documents"""
    if doc is None:
        return None
    if isinstance(doc, dict):
        cleaned = {}
        for key, value in doc.items():
            if key == '_id' or isinstance(value, ObjectId):
                continue
            elif isinstance(value, dict):
                cleaned[key] = clean_mongo_doc(value)
            elif isinstance(value, list):
                cleaned[key] = [clean_mongo_doc(item) if isinstance(item, dict) else item for item in value]
            else:
                cleaned[key] = value
        return cleaned
    return doc

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    payload = {"sub": user_id, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def calculate_rank(level: int) -> str:
    if level >= 80: return "S"
    if level >= 60: return "A"
    if level >= 40: return "B"
    if level >= 25: return "C"
    if level >= 10: return "D"
    return "E"

def calculate_exp_needed(level: int) -> int:
    return int(100 * (1.5 ** (level - 1)))

def get_training_multiplier(level: int) -> float:
    return 1 + (level - 1) * 0.1

# Base exercises that scale with level
BASE_DAILY_EXERCISES = [
    {"name": "Flexiones", "base_reps": 10, "unit": "repeticiones", "stat": "strength"},
    {"name": "Sentadillas", "base_reps": 10, "unit": "repeticiones", "stat": "endurance"},
    {"name": "Abdominales", "base_reps": 10, "unit": "repeticiones", "stat": "vitality"},
    {"name": "Correr", "base_reps": 1, "unit": "km", "stat": "agility"},
]

SPECIAL_DUNGEONS = [
    {"name": "Mazmorra del Dolor", "multiplier": 2, "difficulty": "B", "exp": 500, "gold": 200},
    {"name": "Cueva del Demonio", "multiplier": 3, "difficulty": "A", "exp": 1000, "gold": 500},
    {"name": "Torre de la Sombra", "multiplier": 4, "difficulty": "S", "exp": 2000, "gold": 1000},
    {"name": "Prueba del Novato", "multiplier": 1, "difficulty": "E", "exp": 100, "gold": 50},
    {"name": "Santuario Oscuro", "multiplier": 1.5, "difficulty": "D", "exp": 250, "gold": 100},
    {"name": "Fortaleza de Hielo", "multiplier": 2.5, "difficulty": "C", "exp": 750, "gold": 350},
]

PUNISHMENT_QUESTS = [
    {"name": "Castigo: Resistencia Extrema", "exercises": [{"name": "Burpees", "reps": 50, "unit": "repeticiones"}], "exp": 50},
    {"name": "Castigo: Fuerza Mental", "exercises": [{"name": "Plancha", "reps": 5, "unit": "minutos"}], "exp": 75},
    {"name": "Castigo: Velocidad", "exercises": [{"name": "Sprint", "reps": 10, "unit": "sprints de 100m"}], "exp": 60},
]

SHOP_ITEMS = [
    {"id": "potion_exp_1", "name": "Poción de Experiencia", "description": "+100 EXP instantánea", "price": 100, "type": "consumable", "effect": {"exp": 100}},
    {"id": "potion_exp_2", "name": "Poción de Experiencia Mayor", "description": "+500 EXP instantánea", "price": 400, "type": "consumable", "effect": {"exp": 500}},
    {"id": "title_shadow", "name": "Título: Monarca de las Sombras", "description": "Un título legendario", "price": 5000, "type": "title", "effect": {"title": "Monarca de las Sombras"}},
    {"id": "title_hunter", "name": "Título: Cazador Élite", "description": "Demuestra tu valía", "price": 1000, "type": "title", "effect": {"title": "Cazador Élite"}},
    {"id": "stat_str", "name": "Cristal de Fuerza", "description": "+5 Fuerza permanente", "price": 500, "type": "stat_boost", "effect": {"stat": "strength", "value": 5}},
    {"id": "stat_end", "name": "Cristal de Resistencia", "description": "+5 Resistencia permanente", "price": 500, "type": "stat_boost", "effect": {"stat": "endurance", "value": 5}},
    {"id": "stat_agi", "name": "Cristal de Agilidad", "description": "+5 Agilidad permanente", "price": 500, "type": "stat_boost", "effect": {"stat": "agility", "value": 5}},
    {"id": "stat_vit", "name": "Cristal de Vitalidad", "description": "+5 Vitalidad permanente", "price": 500, "type": "stat_boost", "effect": {"stat": "vitality", "value": 5}},
    {"id": "gold_boost", "name": "Amuleto de Oro", "description": "+50 Oro", "price": 30, "type": "consumable", "effect": {"gold": 50}},
]

ACHIEVEMENTS = [
    {"id": "first_quest", "name": "Primer Paso", "description": "Completa tu primera misión", "reward_gold": 50},
    {"id": "level_10", "name": "Despertar", "description": "Alcanza el nivel 10", "reward_gold": 200},
    {"id": "level_25", "name": "Cazador Rango C", "description": "Alcanza el nivel 25", "reward_gold": 500},
    {"id": "level_50", "name": "Élite", "description": "Alcanza el nivel 50", "reward_gold": 1000},
    {"id": "guild_join", "name": "Compañero", "description": "Únete a un gremio", "reward_gold": 100},
    {"id": "guild_create", "name": "Líder", "description": "Crea un gremio", "reward_gold": 300},
    {"id": "quests_10", "name": "Dedicación", "description": "Completa 10 misiones", "reward_gold": 150},
    {"id": "quests_50", "name": "Imparable", "description": "Completa 50 misiones", "reward_gold": 500},
    {"id": "dungeon_s", "name": "Conquistador", "description": "Completa una mazmorra S", "reward_gold": 2000},
]

# ============== AUTH ENDPOINTS ==============

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="El email ya está registrado")
    
    existing_name = await db.users.find_one({"hunter_name": user_data.hunter_name})
    if existing_name:
        raise HTTPException(status_code=400, detail="El nombre de cazador ya existe")
    
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "hunter_name": user_data.hunter_name,
        "level": 1,
        "experience": 0,
        "rank": "E",
        "gold": 100,
        "title": "Novato",
        "stats": {"strength": 10, "endurance": 10, "agility": 10, "vitality": 10},
        "stat_points": 0,
        "guild_id": None,
        "achievements": [],
        "quests_completed": 0,
        "inventory": [],
        "active_quests": [],
        "punishment_quests": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    token = create_token(user_id)
    return {"token": token, "user_id": user_id, "hunter_name": user_data.hunter_name}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    token = create_token(user["id"])
    return {"token": token, "user_id": user["id"], "hunter_name": user["hunter_name"]}

# ============== USER ENDPOINTS ==============

@api_router.get("/user/profile")
async def get_profile(user: dict = Depends(get_current_user)):
    return {
        "id": user["id"],
        "email": user["email"],
        "hunter_name": user["hunter_name"],
        "level": user["level"],
        "experience": user["experience"],
        "exp_to_next": calculate_exp_needed(user["level"]),
        "rank": user["rank"],
        "gold": user["gold"],
        "title": user["title"],
        "stats": user["stats"],
        "stat_points": user.get("stat_points", 0),
        "guild_id": user.get("guild_id"),
        "achievements": user.get("achievements", []),
        "quests_completed": user.get("quests_completed", 0),
        "inventory": user.get("inventory", []),
        "created_at": user["created_at"],
    }

@api_router.post("/user/upgrade-stat")
async def upgrade_stat(data: StatUpgrade, user: dict = Depends(get_current_user)):
    stat_points = user.get("stat_points", 0)
    if stat_points < data.points:
        raise HTTPException(status_code=400, detail="No tienes suficientes puntos de estadística")
    
    if data.stat_name not in ["strength", "endurance", "agility", "vitality"]:
        raise HTTPException(status_code=400, detail="Estadística inválida")
    
    await db.users.update_one(
        {"id": user["id"]},
        {
            "$inc": {
                f"stats.{data.stat_name}": data.points,
                "stat_points": -data.points
            }
        }
    )
    return {"success": True, "message": f"{data.stat_name} aumentada en {data.points}"}

# ============== QUESTS ENDPOINTS ==============

@api_router.get("/quests/daily")
async def get_daily_quests(user: dict = Depends(get_current_user)):
    level = user["level"]
    multiplier = get_training_multiplier(level)
    
    exercises = []
    for ex in BASE_DAILY_EXERCISES:
        reps = int(ex["base_reps"] * multiplier)
        exercises.append({
            "name": ex["name"],
            "reps": reps,
            "unit": ex["unit"],
            "stat": ex["stat"]
        })
    
    # Check if user has daily quest for today
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    existing = await db.daily_quests.find_one({"user_id": user["id"], "date": today})
    
    if existing:
        # Clean and return existing quest
        cleaned = clean_mongo_doc(existing)
        if "user_id" in cleaned:
            del cleaned["user_id"]
        return cleaned
    
    quest = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "date": today,
        "name": "Entrenamiento Diario del Sistema",
        "description": f"Completa el entrenamiento básico. Nivel {level}",
        "quest_type": "daily",
        "exercises": exercises,
        "exp_reward": int(50 * multiplier),
        "gold_reward": int(20 * multiplier),
        "time_limit_hours": 24,
        "difficulty": calculate_rank(level),
        "is_completed": False,
        "deadline": (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Create a copy for insertion (with user_id) and response (without user_id)
    quest_to_insert = quest.copy()
    await db.daily_quests.insert_one(quest_to_insert)
    
    # Return clean quest without user_id and any potential ObjectIds
    response_quest = clean_mongo_doc(quest)
    if "user_id" in response_quest:
        del response_quest["user_id"]
    return response_quest

@api_router.get("/quests/special")
async def get_special_quests(user: dict = Depends(get_current_user)):
    level = user["level"]
    multiplier = get_training_multiplier(level)
    
    available_dungeons = []
    for dungeon in SPECIAL_DUNGEONS:
        # Filter by rank requirements
        rank_order = {"E": 1, "D": 2, "C": 3, "B": 4, "A": 5, "S": 6}
        user_rank_val = rank_order.get(user["rank"], 1)
        dungeon_rank_val = rank_order.get(dungeon["difficulty"], 1)
        
        if dungeon_rank_val <= user_rank_val + 1:  # Can attempt one rank above
            exercises = []
            for ex in BASE_DAILY_EXERCISES:
                reps = int(ex["base_reps"] * multiplier * dungeon["multiplier"])
                exercises.append({"name": ex["name"], "reps": reps, "unit": ex["unit"], "stat": ex["stat"]})
            
            available_dungeons.append({
                "id": f"dungeon_{dungeon['name'].lower().replace(' ', '_')}",
                "name": dungeon["name"],
                "description": f"Mazmorra de dificultad {dungeon['difficulty']}",
                "quest_type": "special",
                "exercises": exercises,
                "exp_reward": int(dungeon["exp"] * multiplier),
                "gold_reward": int(dungeon["gold"] * multiplier),
                "time_limit_hours": 48,
                "difficulty": dungeon["difficulty"],
                "is_completed": False
            })
    
    return available_dungeons

@api_router.get("/quests/punishment")
async def get_punishment_quests(user: dict = Depends(get_current_user)):
    punishments = user.get("punishment_quests", [])
    return punishments

@api_router.post("/quests/complete")
async def complete_quest(data: CompleteQuest, user: dict = Depends(get_current_user)):
    quest_id = data.quest_id
    
    # Check daily quest
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    daily = await db.daily_quests.find_one({"id": quest_id, "user_id": user["id"]})
    daily = clean_mongo_doc(daily)
    
    if daily:
        if daily["is_completed"]:
            raise HTTPException(status_code=400, detail="Misión ya completada")
        
        await db.daily_quests.update_one({"id": quest_id}, {"$set": {"is_completed": True}})
        exp_reward = daily["exp_reward"]
        gold_reward = daily["gold_reward"]
    elif quest_id.startswith("dungeon_"):
        # Special dungeon quest
        level = user["level"]
        multiplier = get_training_multiplier(level)
        dungeon = next((d for d in SPECIAL_DUNGEONS if f"dungeon_{d['name'].lower().replace(' ', '_')}" == quest_id), None)
        if not dungeon:
            raise HTTPException(status_code=404, detail="Mazmorra no encontrada")
        exp_reward = int(dungeon["exp"] * multiplier)
        gold_reward = int(dungeon["gold"] * multiplier)
        
        # Check for S rank dungeon achievement
        if dungeon["difficulty"] == "S" and "dungeon_s" not in user.get("achievements", []):
            await unlock_achievement(user["id"], "dungeon_s")
    elif quest_id.startswith("punishment_"):
        # Punishment quest
        punishments = user.get("punishment_quests", [])
        punishment = next((p for p in punishments if p["id"] == quest_id), None)
        if not punishment:
            raise HTTPException(status_code=404, detail="Castigo no encontrado")
        
        exp_reward = punishment["exp_reward"]
        gold_reward = 0
        
        # Remove punishment from list
        await db.users.update_one(
            {"id": user["id"]},
            {"$pull": {"punishment_quests": {"id": quest_id}}}
        )
    else:
        raise HTTPException(status_code=404, detail="Misión no encontrada")
    
    # Update user
    new_exp = user["experience"] + exp_reward
    new_level = user["level"]
    stat_points_gained = 0
    exp_needed = calculate_exp_needed(new_level)
    
    while new_exp >= exp_needed:
        new_exp -= exp_needed
        new_level += 1
        stat_points_gained += 3
        exp_needed = calculate_exp_needed(new_level)
    
    new_rank = calculate_rank(new_level)
    quests_completed = user.get("quests_completed", 0) + 1
    
    await db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {
                "experience": new_exp,
                "level": new_level,
                "rank": new_rank,
            },
            "$inc": {
                "gold": gold_reward,
                "stat_points": stat_points_gained,
                "quests_completed": 1
            }
        }
    )
    
    # Check achievements
    achievements_unlocked = []
    if quests_completed == 1:
        achievements_unlocked.append(await unlock_achievement(user["id"], "first_quest"))
    if quests_completed == 10 and "quests_10" not in user.get("achievements", []):
        achievements_unlocked.append(await unlock_achievement(user["id"], "quests_10"))
    if quests_completed == 50 and "quests_50" not in user.get("achievements", []):
        achievements_unlocked.append(await unlock_achievement(user["id"], "quests_50"))
    if new_level >= 10 and "level_10" not in user.get("achievements", []):
        achievements_unlocked.append(await unlock_achievement(user["id"], "level_10"))
    if new_level >= 25 and "level_25" not in user.get("achievements", []):
        achievements_unlocked.append(await unlock_achievement(user["id"], "level_25"))
    if new_level >= 50 and "level_50" not in user.get("achievements", []):
        achievements_unlocked.append(await unlock_achievement(user["id"], "level_50"))
    
    return {
        "success": True,
        "exp_gained": exp_reward,
        "gold_gained": gold_reward,
        "new_level": new_level,
        "new_exp": new_exp,
        "exp_to_next": exp_needed,
        "new_rank": new_rank,
        "stat_points_gained": stat_points_gained,
        "level_up": new_level > user["level"],
        "achievements_unlocked": [a for a in achievements_unlocked if a]
    }

@api_router.post("/quests/fail")
async def fail_quest(data: CompleteQuest, user: dict = Depends(get_current_user)):
    # Add punishment quest and deduct experience
    punishment = random.choice(PUNISHMENT_QUESTS)
    punishment_quest = {
        "id": f"punishment_{str(uuid.uuid4())[:8]}",
        "name": punishment["name"],
        "exercises": punishment["exercises"],
        "exp_reward": punishment["exp"],
        "quest_type": "punishment",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    exp_penalty = int(user["experience"] * 0.1)  # 10% exp loss
    new_exp = max(0, user["experience"] - exp_penalty)
    
    await db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {"experience": new_exp},
            "$push": {"punishment_quests": punishment_quest}
        }
    )
    
    return {
        "success": True,
        "exp_lost": exp_penalty,
        "punishment_assigned": punishment_quest["name"],
        "message": "[SISTEMA] Has fallado la misión. Se te ha asignado un castigo."
    }

async def unlock_achievement(user_id: str, achievement_id: str):
    achievement = next((a for a in ACHIEVEMENTS if a["id"] == achievement_id), None)
    if not achievement:
        return None
    
    await db.users.update_one(
        {"id": user_id},
        {
            "$addToSet": {"achievements": achievement_id},
            "$inc": {"gold": achievement["reward_gold"]}
        }
    )
    return achievement

# ============== SHOP ENDPOINTS ==============

@api_router.get("/shop/items")
async def get_shop_items(user: dict = Depends(get_current_user)):
    return SHOP_ITEMS

@api_router.post("/shop/buy")
async def buy_item(data: ShopPurchase, user: dict = Depends(get_current_user)):
    item = next((i for i in SHOP_ITEMS if i["id"] == data.item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Item no encontrado")
    
    if user["gold"] < item["price"]:
        raise HTTPException(status_code=400, detail="Oro insuficiente")
    
    update_ops = {"$inc": {"gold": -item["price"]}}
    
    if item["type"] == "consumable":
        if "exp" in item["effect"]:
            update_ops["$inc"]["experience"] = item["effect"]["exp"]
        if "gold" in item["effect"]:
            update_ops["$inc"]["gold"] = update_ops["$inc"].get("gold", 0) + item["effect"]["gold"]
    elif item["type"] == "title":
        update_ops["$set"] = {"title": item["effect"]["title"]}
    elif item["type"] == "stat_boost":
        stat = item["effect"]["stat"]
        value = item["effect"]["value"]
        update_ops["$inc"][f"stats.{stat}"] = value
    
    await db.users.update_one({"id": user["id"]}, update_ops)
    
    return {"success": True, "message": f"Has comprado {item['name']}"}

# ============== GUILD ENDPOINTS ==============

@api_router.get("/guilds")
async def get_guilds():
    guilds = await db.guilds.find({}, {"_id": 0}).to_list(100)
    return guilds

@api_router.post("/guilds/create")
async def create_guild(data: GuildCreate, user: dict = Depends(get_current_user)):
    if user.get("guild_id"):
        raise HTTPException(status_code=400, detail="Ya perteneces a un gremio")
    
    existing = await db.guilds.find_one({"name": data.name})
    if existing:
        raise HTTPException(status_code=400, detail="Ya existe un gremio con ese nombre")
    
    guild_id = str(uuid.uuid4())
    guild = {
        "id": guild_id,
        "name": data.name,
        "description": data.description,
        "leader_id": user["id"],
        "leader_name": user["hunter_name"],
        "members": [user["id"]],
        "member_count": 1,
        "total_level": user["level"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.guilds.insert_one(guild)
    
    await db.users.update_one({"id": user["id"]}, {"$set": {"guild_id": guild_id}})
    
    # Achievement
    if "guild_create" not in user.get("achievements", []):
        await unlock_achievement(user["id"], "guild_create")
    
    return {"success": True, "guild_id": guild_id, "message": f"Gremio '{data.name}' creado"}

@api_router.post("/guilds/join")
async def join_guild(data: GuildJoin, user: dict = Depends(get_current_user)):
    if user.get("guild_id"):
        raise HTTPException(status_code=400, detail="Ya perteneces a un gremio")
    
    guild = await db.guilds.find_one({"id": data.guild_id}, {"_id": 0})
    if not guild:
        raise HTTPException(status_code=404, detail="Gremio no encontrado")
    
    await db.guilds.update_one(
        {"id": data.guild_id},
        {
            "$push": {"members": user["id"]},
            "$inc": {"member_count": 1, "total_level": user["level"]}
        }
    )
    await db.users.update_one({"id": user["id"]}, {"$set": {"guild_id": data.guild_id}})
    
    # Achievement
    if "guild_join" not in user.get("achievements", []):
        await unlock_achievement(user["id"], "guild_join")
    
    return {"success": True, "message": f"Te has unido al gremio '{guild['name']}'"}

@api_router.post("/guilds/leave")
async def leave_guild(user: dict = Depends(get_current_user)):
    if not user.get("guild_id"):
        raise HTTPException(status_code=400, detail="No perteneces a ningún gremio")
    
    guild = await db.guilds.find_one({"id": user["guild_id"]}, {"_id": 0})
    if guild and guild["leader_id"] == user["id"]:
        # If leader, delete guild
        await db.guilds.delete_one({"id": user["guild_id"]})
        # Update all members
        await db.users.update_many({"guild_id": user["guild_id"]}, {"$set": {"guild_id": None}})
    else:
        await db.guilds.update_one(
            {"id": user["guild_id"]},
            {
                "$pull": {"members": user["id"]},
                "$inc": {"member_count": -1, "total_level": -user["level"]}
            }
        )
        await db.users.update_one({"id": user["id"]}, {"$set": {"guild_id": None}})
    
    return {"success": True, "message": "Has abandonado el gremio"}

@api_router.get("/guilds/{guild_id}")
async def get_guild_details(guild_id: str):
    guild = await db.guilds.find_one({"id": guild_id}, {"_id": 0})
    if not guild:
        raise HTTPException(status_code=404, detail="Gremio no encontrado")
    
    # Get members info
    members = await db.users.find(
        {"id": {"$in": guild["members"]}},
        {"_id": 0, "id": 1, "hunter_name": 1, "level": 1, "rank": 1}
    ).to_list(100)
    
    guild["members_info"] = members
    return guild

# ============== RANKING ENDPOINTS ==============

@api_router.get("/ranking")
async def get_ranking():
    users = await db.users.find(
        {},
        {"_id": 0, "id": 1, "hunter_name": 1, "level": 1, "rank": 1, "title": 1, "quests_completed": 1}
    ).sort("level", -1).to_list(100)
    
    for i, user in enumerate(users):
        user["position"] = i + 1
    
    return users

@api_router.get("/ranking/guilds")
async def get_guild_ranking():
    guilds = await db.guilds.find(
        {},
        {"_id": 0, "id": 1, "name": 1, "member_count": 1, "total_level": 1, "leader_name": 1}
    ).sort("total_level", -1).to_list(50)
    
    for i, guild in enumerate(guilds):
        guild["position"] = i + 1
    
    return guilds

# ============== ACHIEVEMENTS ENDPOINTS ==============

@api_router.get("/achievements")
async def get_achievements(user: dict = Depends(get_current_user)):
    user_achievements = user.get("achievements", [])
    result = []
    for ach in ACHIEVEMENTS:
        result.append({
            **ach,
            "unlocked": ach["id"] in user_achievements
        })
    return result

# ============== ROOT ==============

@api_router.get("/")
async def root():
    return {"message": "Sistema Solo Leveling API"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

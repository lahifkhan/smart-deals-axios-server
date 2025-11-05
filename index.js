const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

const app = express();
const port = process.env.port || 3000;

// middle ware
app.use(cors());
app.use(express.json());

const serviceAccount = require("./smart-deals-auth-firebase-adminSdk.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const varifyFirebaseTokenAxios = async (req, res, next) => {
  if (!req.headers.authorization) {
    return res.status(401).send({ message: "UnAuthorize access" });
  }

  const token = req.headers.authorization.split(" ")[1];
  if (!token) {
    return res.status(401).send({ message: "Unauthorize access" });
  }

  try {
    const userInfo = await admin.auth().verifyIdToken(token);
    console.log(userInfo);
    req.token_email = userInfo.email;
    next();
  } catch {
    console.log("invalid user");
    return res.status(401).send({ message: "Unauthorize accessToken" });
  }
};

const varifyFirebaseToken = async (req, res, next) => {
  // console.log("from server token", req.headers.authorization);

  if (!req.headers.authorization) {
    return res.status(401).send({ message: "Unauthrize excess" });
  }
  const token = req.headers.authorization.split(" ")[1];
  console.log(token);
  if (!token) {
    return res.status(401).send({ message: "Unauthorize access" });
  }

  try {
    const userInfo = await admin.auth().verifyIdToken(token);
    console.log(userInfo);
    req.token_email = userInfo.email;
    next();
  } catch {
    console.log("invalid token");
    res.status(401).send({ message: "unAuthorize Excess" });
  }
};

const uri =
  "mongodb+srv://smartDbUser:rwtU0fU4cPATo4Vd@cluster0.xyz4gji.mongodb.net/?appName=Cluster0";

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

app.get("/", (req, res) => {
  res.send("Hello from smart deals");
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    const db = client.db("smart_db");
    const productCollect = db.collection("products");
    const bidsCollection = db.collection("Bids");
    const userCollection = db.collection("user");

    app.post("/user", async (req, res) => {
      const newUser = req.body;

      const email = req.body.email;
      const query = { email: email };
      const existingUser = await userCollection.findOne(query);
      if (existingUser) {
        res.send("user already exists");
      } else {
        const result = await userCollection.insertOne(newUser);
        res.send(result);
      }
    });

    app.get("/products", async (req, res) => {
      //   const cursor = productCollect
      //     .find()
      //     .sort({ price_min: 1 })
      //     .skip(3)
      //     .project({ title: 1 });
      console.log(req.query);

      const email = req.query.email;
      const query = {};
      if (email) {
        query.email = email;
      }

      const cursor = productCollect.find(query);
      const allValues = await cursor.toArray();
      res.send(allValues);
    });

    app.get("/products/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: id };
      const result = await productCollect.findOne(query);
      res.send(result);
    });

    app.post("/products", varifyFirebaseTokenAxios, async (req, res) => {
      const newProducts = req.body;
      const result = await productCollect.insertOne(newProducts);
      res.send(result);
    });

    app.patch("/products/:id", async (req, res) => {
      const updatedProduct = req.body;
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };

      const update = {
        $set: {
          name: updatedProduct.name,
          price: updatedProduct.price,
        },
      };

      const result = await productCollect.updateOne(query, update);
      res.send(result);
    });

    app.delete("/products/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await productCollect.deleteOne(query);
      res.send(result);
    });

    // latest product

    app.get("/latestProducts", async (req, res) => {
      const cursor = productCollect
        .find()
        .sort({
          created_at: -1,
        })
        .limit(6);
      const result = await cursor.toArray();
      res.send(result);
    });

    // bids start

    app.get("/bids", varifyFirebaseToken, async (req, res) => {
      console.log(req.query);
      const email = req.query.email;
      const query = {};
      if (email) {
        if (email != req.token_email) {
          return res.status(403).send({ message: "forbidden access" });
        }
        query.buyer_email = email;
      }
      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    });

    // for load specific product bids
    app.get("/bids/:productId", async (req, res) => {
      console.log("header", req.headers);
      const productId = req.params.productId;
      const query = { product: productId };
      const cursor = bidsCollection.find(query).sort({ bid_price: -1 });
      const result = await cursor.toArray();
      res.send(result);
    });
    app.post("/bids", async (req, res) => {
      const newBids = req.body;
      const result = await bidsCollection.insertOne(newBids);
      res.send(result);
    });

    app.delete("/bids/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bidsCollection.deleteOne(query);
      res.send(result);
    });

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(` smart-deals app listening on port ${port}`);
});

// rwtU0fU4cPATo4Vd

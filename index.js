const fs = require('fs');
const zlib = require('zlib');
const express = require('express');

const app = express();
app.use(express.json()); 

const filePath = './users.json';

const getUsers = () => JSON.parse(fs.readFileSync(filePath, 'utf-8'));
const saveUsers = (users) => fs.writeFileSync(filePath, JSON.stringify(users, null, 2));

// Part1: Core Modules
// 1. Use a readable stream to read a file in chunks and log each chunk.
const readableStream = fs.createReadStream("./big.txt", { encoding: "utf8" });
readableStream.on("data", (chunk) => {
    console.log("Received chunk:", chunk);
});

//2. Use readable and writable streams to copy content from one file to another
const src = fs.createReadStream('./source.txt');
const dest = fs.createWriteStream('./dest.txt');
src.pipe(dest);

//3. Create a pipeline that reads a file, compresses it, and writes it to another file.
const src3 = fs.createReadStream("./data.txt");
const dest3 = fs.createWriteStream("./data.txt.gz");
const gzip = zlib.createGzip();
src3.pipe(gzip).pipe(dest3);

// Part2: Simple CRUD Operations Using HTTP
// 1. Create an API that adds a new user to your users stored in a JSON file. (ensure that the email of the new user doesn’t exist before) 
// o URL: POST /user
app.post('/user', (req, res) => {
    try {
        const { id, name, age, email } = req.body;
        const users = getUsers();
        const userExists = users.find(u => u.email === email);
        if (userExists) return res.json({ message: "Email already exists." });

        users.push({ id, name, age, email });
        saveUsers(users);
        res.json({ message: "User added successfully." });
    } catch (error) {
        res.status(500).json({ message: "Error", error: error.message });
    }
});

// 2. Create an API that updates an existing user's name, age, or email by their ID. The user ID should be retrieved from the URL 
// Note: Remember to update the corresponding values in the JSON file
// o URL: PATCH /user/id

app.put('/user/:id', (req, res) => {
    const { id } = req.params; 
    const { name, age, email } = req.body;
    let users = getUsers();
    const userIndex = users.findIndex(u => u.id == id);
    if (userIndex === -1) return res.json({ message: "User not found" });

    users[userIndex] = { ...users[userIndex], name, age, email };
    saveUsers(users);
    res.json({ message: "User updated successfully." });
});

// 3. Create an API that deletes a User by ID. The user id should be retrieved from the URL 
// Note: Remember to delete the user from the file
// o URL: DELETE /user/id

app.delete('/user', (req, res) => {
    const { id } = req.body;
    let users = getUsers();
    const newUsers = users.filter(u => u.id != id);
    if (users.length === newUsers.length) return res.json({ message: "User ID not found." });
    saveUsers(newUsers);
    res.json({ message: "User deleted successfully." });
});

// 4. Create an API that gets all users from the JSON file. 
// o URL: GET /user

app.get('/user', (req, res) => {
    const users = getUsers();
    res.json(users);
});

// 5. Create an API that gets User by ID. 
// o URL: GET /user/:id

app.get('/user/:id', (req, res) => {
    const { id } = req.params;
    const users = getUsers();
    const user = users.find(u => u.id == id);
    if (!user) return res.json({ message: "User not found." });
    res.json(user);
});

app.listen(3000, () => {
    console.log("Server is running on http://localhost:3000");
});

//Part3: Node Internals
/*
1. What is the Event Loop in Node.js?
    Answer: It is the core engine responsible for executing asynchronous operations in Node.js, enabling the application to operate in a non-blocking manner , The Event Loop acts as an intelligent monitor that coordinates between two fundamental components:
    The Call Stack: The location where the currently executing (synchronous) code resides.
    The Callback Queue: The location where the results of long-running operations (such as reading a file or making an API request) wait after their completion ,It constantly monitors the Call Stack.
    Only when the Stack becomes completely empty (i.e., the execution of the main code has finished) does the Event Loop retrieve the first task from the Callback Queue.
    It places this task onto the Stack to be executed immediately.

2. What is Libuv and What Role Does It Play in Node.js?
    Answer: It is an open-source software library written in C. Within Node.js, it is the component responsible for managing tasks that require interaction with the operating system (OS) as well as long-running operations , Libuv acts as a backend engine that executes three fundamental tasks:
    The Event Loop: It provides the actual code that manages the "event loop" and orchestrates data flow.
    Asynchronous I/O: It enables Node.js to perform input/output tasks (such as reading files or handling network requests) without blocking the program's execution.
    The Thread Pool: It provides a pool of "threads" to execute heavy tasks (such as data encryption or file compression) off the main execution path.
    Libuv is the primary reason why Node.js is characterized as "non-blocking."
    How? Instead of waiting for a task to complete, Node.js delegates it to Libuv.
    The Result: The main thread remains available to accept new requests, while Libuv works in the background to complete the demanding tasks.


3. How Does Node.js Handle Asynchronous Operations Under the Hood?
    Answer: Node.js handles asynchronous operations by offloading them to Libuv, which manages the execution in the background, allowing the main thread to stay responsive ,When an async function is called (like reading a file or a network request), Node.js doesn't wait. Instead, it sends the task to Libuv ,Libuv handles the task using either the Operating System kernel (for networking) or the Thread Pool (for heavy tasks like file I/O). The main thread is now free to handle other requests , Once the background task is finished, Libuv places the associated Callback function into the Callback Queue (or Task Queue), The Event Loop constantly monitors the Call Stack. As soon as the stack is empty, it pulls the callback from the Queue and pushes it onto the Stack to be executed.


4. What is the Difference Between the Call Stack, Event Queue, and Event Loop in Node.js?
    Answer:Call Stack: Executes current code./Callback Queue: Holds callbacks waiting for execution./Event Loop: Orchestrates the movement between the two.


5. What is the Node.js Thread Pool and How to Set the Thread Pool Size?
    Answer:The Thread Pool is a part of Libuv that consists of a set of background threads used to execute "expensive" or "heavy" operations that would otherwise block the main execution thread , Examples of Usage : File System (fs): Handling complex file operations/ Cryptography (crypto): Functions like pbkdf2 or randomBytes/Compression (zlib)/DNS: Resolving hostnames ,,, Default Size: By default, Libuv provides 4 threads ,,,,  increase the number of threads to improve performance for heavy tasks by setting an environment variable before running your app ,,, Resizing by Typing in the Terminal (UV_THREADPOOL_SIZE=8 node index.js)


6. How Does Node.js Handle Blocking and Non-Blocking Code Execution?
    Answer:A. Blocking (Synchronous)=>The execution of the JavaScript code must wait until a non-JavaScript operation completes. This happens because the Event Loop is "blocked" and cannot do anything else Example: fs.readFileSync()If you are reading a 2GB file, the server will not respond to any other user until the file is completely read.
    B. Non-Blocking (Asynchronous)=>The execution of the JavaScript code continues immediately after the I/O call is made. The operation happens in the background, and a callback is used to notify the program when it's done Example: fs.readFile() he server starts reading the file and immediately moves to the next line of code, staying ready to receive new requests from other users.

*/



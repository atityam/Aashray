import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, addDoc, collection, onSnapshot, query, setDoc } from 'firebase/firestore';

// Lucide Icons
const SendIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-send">
        <path d="m22 2-7 18-1-6-4-4-6-1z" />
        <path d="M22 2 11 13" />
    </svg>
);

const CopyIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-copy-icon">
        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
);

const LoadingDots = () => (
    <div className="flex justify-center items-center h-5 mt-1">
        <div className="dot animate-[bounce_1.4s_infinite_ease-in-out_both] bg-zinc-400 w-2 h-2 rounded-full mx-1" style={{ animationDelay: '-0.32s' }}></div>
        <div className="dot animate-[bounce_1.4s_infinite_ease-in-out_both] bg-zinc-400 w-2 h-2 rounded-full mx-1" style={{ animationDelay: '-0.16s' }}></div>
        <div className="dot animate-[bounce_1.4s_infinite_ease-in-out_both] bg-zinc-400 w-2 h-2 rounded-full mx-1"></div>
    </div>
);

const ChatMessage = ({ message, sender, isUser }) => (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
        <div className={`p-3 rounded-2xl max-w-xs md:max-w-md shadow-md ${isUser ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-zinc-200 text-zinc-900 rounded-bl-none'}`}>
            <p className="text-sm md:text-base">{message}</p>
        </div>
    </div>
);

// Firebase configuration object
const firebaseConfig = {
    apiKey: "AIzaSyC_gqZ2Rkrkl-WyjyoycLpWz-_uKII7uUk",
    authDomain: "aashray-fab3b.firebaseapp.com",
    projectId: "aashray-fab3b",
    storageBucket: "aashray-fab3b.firebasestorage.app",
    messagingSenderId: "1047344632267",
    appId: "1:1047344632267:web:7b08508044a99cce46e64e",
    measurementId: "G-CGYCNQEJG3"
};

const App = () => {
    const [messages, setMessages] = useState([]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [db, setDb] = useState(null);
    const [auth, setAuth] = useState(null);
    const [userId, setUserId] = useState(null);
    const [conversationId, setConversationId] = useState(null);
    const [joinInput, setJoinInput] = useState('');
    const [showCopyMessage, setShowCopyMessage] = useState(false);
    const messagesEndRef = useRef(null);

    // Initial Firebase setup and auth
    useEffect(() => {
        try {
            const app = initializeApp(firebaseConfig);
            const firestoreDb = getFirestore(app);
            const firebaseAuth = getAuth(app);
            setDb(firestoreDb);
            setAuth(firebaseAuth);

            const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
                if (user) {
                    setUserId(user.uid);
                } else {
                    try {
                        const token = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
                        if (token) {
                            await signInWithCustomToken(firebaseAuth, token);
                        } else {
                            await signInAnonymously(firebaseAuth);
                        }
                    } catch (error) {
                        console.error("Firebase auth error:", error);
                    }
                }
            });

            return () => unsubscribe();
        } catch (error) {
            console.error("Firebase initialization failed:", error);
        }
    }, []);

    // Firestore listener for real-time messages within a conversation
    useEffect(() => {
        if (db && userId && conversationId) {
            const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
            const messagesCollectionPath = `artifacts/${appId}/public/data/conversations/${conversationId}/messages`;
            const messagesCollection = collection(db, messagesCollectionPath);
            const q = query(messagesCollection);

            const unsubscribe = onSnapshot(q, (querySnapshot) => {
                const fetchedMessages = [];
                querySnapshot.forEach((doc) => {
                    const data = doc.data();
                    if (data.timestamp) {
                        fetchedMessages.push({ ...data, id: doc.id });
                    }
                });
                fetchedMessages.sort((a, b) => a.timestamp - b.timestamp);
                setMessages(fetchedMessages);
            }, (error) => {
                console.error("Error fetching messages:", error);
            });

            return () => unsubscribe();
        }
    }, [db, userId, conversationId]);

    // Scroll to the latest message
    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    const handleSendMessage = async (event) => {
        event.preventDefault();
        const text = inputValue.trim();
        if (!text || isLoading || !db || !userId || !conversationId) return;

        setIsLoading(true);
        setInputValue('');

        try {
            const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
            const messagesCollectionPath = `artifacts/${appId}/public/data/conversations/${conversationId}/messages`;

            // Add user message to Firestore
            await addDoc(collection(db, messagesCollectionPath), {
                text: text,
                sender: userId,
                timestamp: Date.now(),
            });

            // Call the AI and add its response to Firestore
            await generateGeminiResponse(text, messagesCollectionPath);

        } catch (error) {
            console.error('Error sending message or generating response:', error);
            const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
            await addDoc(collection(db, `artifacts/${appId}/public/data/conversations/${conversationId}/messages`), {
                text: "An error occurred. Please try again.",
                sender: "bot",
                timestamp: Date.now()
            });
        } finally {
            setIsLoading(false);
        }
    };

    const generateGeminiResponse = async (userPrompt, messagesCollectionPath) => {
        const apiKey = ""; // Leave as empty string for Canvas.
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

        const systemPrompt = "You are 'Aashray', a confidential and empathetic AI mental wellness guide designed specifically for Indian youth. Your purpose is to provide a non-judgmental space for users to express their feelings and offer supportive guidance. You are NOT a therapist or a substitute for professional medical advice. Your responses should be conversational, kind, and culturally sensitive. Focus on providing general information about emotional well-being, suggesting simple self-care techniques, and helping destigmatize mental health discussions. If a user expresses severe distress, self-harm, or a crisis, you must gently but clearly advise them to seek immediate professional help and provide a generic message about emergency services, and mention that you cannot provide medical advice. Be supportive and nurturing, always encouraging positive habits.";

        const payload = {
            contents: [{ parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
        };

        try {
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('API Error:', errorData);
                throw new Error('Failed to get a response from the AI.');
            }

            const result = await response.json();
            const candidate = result.candidates?.[0];
            const text = candidate?.content?.parts?.[0]?.text;

            if (text) {
                await addDoc(collection(db, messagesCollectionPath), {
                    text: text,
                    sender: "bot",
                    timestamp: Date.now(),
                });
            } else {
                await addDoc(collection(db, messagesCollectionPath), {
                    text: 'I apologize, but I am unable to respond at this time. Please try again later.',
                    sender: "bot",
                    timestamp: Date.now(),
                });
            }
        } catch (error) {
            console.error('Fetch Error:', error);
            throw error;
        }
    };

    const createNewChat = async () => {
        if (!db || !userId) return;
        setIsLoading(true);
        try {
            const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
            const conversationDocRef = await addDoc(collection(db, `artifacts/${appId}/public/data/conversations`), {
                createdAt: Date.now(),
                participants: [userId],
            });
            setConversationId(conversationDocRef.id);
            setIsLoading(false);
            setMessages([]);

            // Add initial bot message
            const messagesCollectionPath = `artifacts/${appId}/public/data/conversations/${conversationDocRef.id}/messages`;
            await addDoc(collection(db, messagesCollectionPath), {
                text: "Hello, welcome to Aashray. I'm here to listen. How can I help you today?",
                sender: "bot",
                timestamp: Date.now(),
            });

        } catch (error) {
            console.error("Error creating new chat:", error);
            setIsLoading(false);
        }
    };

    const handleJoinChat = () => {
        if (joinInput.trim()) {
            setConversationId(joinInput.trim());
            setJoinInput('');
        }
    };

    const handleCopy = (text) => {
        // Use a fallback for the Clipboard API due to browser restrictions
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            setShowCopyMessage(true);
            setTimeout(() => {
                setShowCopyMessage(false);
            }, 3000);
        } catch (err) {
            console.error("Failed to copy text:", err);
            setShowCopyMessage(true);
            setTimeout(() => {
                setShowCopyMessage(false);
            }, 3000);
        } finally {
            document.body.removeChild(textarea);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-100 flex items-center justify-center p-4 antialiased">
            <div className="bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col w-full max-w-3xl h-[90vh] md:h-[80vh]">
                <header className="p-6 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-t-3xl shadow-lg">
                    <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-center">Aashray</h1>
                    <p className="mt-1 text-sm md:text-base opacity-90 text-center">Your Confidential AI Mental Wellness Guide</p>
                    <div className="mt-4 flex flex-col items-center justify-center space-y-2 text-xs">
                        {userId && (
                            <div className="flex items-center space-x-2">
                                <span className="text-white opacity-75">Your User ID:</span>
                                <span className="bg-indigo-700 px-2 py-1 rounded-full font-mono break-all text-white opacity-90">
                                    {userId}
                                </span>
                                <button
                                    onClick={() => handleCopy(userId)}
                                    className="p-1 rounded-full bg-indigo-500 text-white hover:bg-indigo-400 transition-colors"
                                >
                                    <CopyIcon />
                                </button>
                            </div>
                        )}
                        {conversationId && (
                            <div className="flex items-center space-x-2">
                                <span className="text-white opacity-75">Conversation ID:</span>
                                <span className="bg-indigo-700 px-2 py-1 rounded-full font-mono break-all text-white opacity-90">
                                    {conversationId}
                                </span>
                                <button
                                    onClick={() => handleCopy(conversationId)}
                                    className="p-1 rounded-full bg-indigo-500 text-white hover:bg-indigo-400 transition-colors"
                                >
                                    <CopyIcon />
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="mt-4 flex flex-col md:flex-row gap-2 justify-center">
                        <button
                            onClick={createNewChat}
                            className="bg-purple-500 text-white px-4 py-2 rounded-full shadow-md hover:bg-purple-600 transition-colors"
                        >
                            Start New Chat
                        </button>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={joinInput}
                                onChange={(e) => setJoinInput(e.target.value)}
                                className="px-4 py-2 text-sm text-zinc-800 rounded-full w-full bg-zinc-100 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                                placeholder="Paste Conversation ID..."
                            />
                            <button
                                onClick={handleJoinChat}
                                className="bg-purple-500 text-white px-4 py-2 rounded-full shadow-md hover:bg-purple-600 transition-colors"
                            >
                                Join
                            </button>
                        </div>
                    </div>
                </header>

                <div className="flex-1 p-6 space-y-4 overflow-y-auto custom-scrollbar">
                    {messages.length === 0 && !isLoading && (
                        <div className="text-center text-zinc-500 p-6">
                            <p className="mb-2">Start a new chat or join an existing conversation using the controls above.</p>
                            <div className="flex justify-center items-center">

                            </div>
                        </div>
                    )}
                    {messages.map((msg) => (
                        <ChatMessage
                            key={msg.id}
                            message={msg.text}
                            sender={msg.sender}
                            isUser={msg.sender === userId}
                        />
                    ))}
                    {isLoading && <LoadingDots />}
                    <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-4 border-t border-zinc-200 bg-white">
                    <div className="flex items-center space-x-3">
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            className="flex-1 px-5 py-3 text-sm md:text-base bg-zinc-100 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-200"
                            placeholder="Type your message here..."
                            disabled={isLoading || !conversationId}
                        />
                        <button
                            type="submit"
                            className="p-3 rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={isLoading || !inputValue.trim() || !conversationId}
                        >
                            <SendIcon />
                        </button>
                    </div>
                </form>

                {showCopyMessage && (
                    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-zinc-800 text-white px-4 py-2 rounded-full shadow-lg transition-all duration-300">
                        Copied to clipboard!
                    </div>
                )}
            </div>
        </div>
    );
};

export default App;

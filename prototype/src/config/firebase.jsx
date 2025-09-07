// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyC_gqZ2Rkrkl-WyjyoycLpWz-_uKII7uUk",
  authDomain: "aashray-fab3b.firebaseapp.com",
  projectId: "aashray-fab3b",
  storageBucket: "aashray-fab3b.firebasestorage.app",
  messagingSenderId: "1047344632267",
  appId: "1:1047344632267:web:7b08508044a99cce46e64e",
  measurementId: "G-CGYCNQEJG3"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
import React, { createContext, useContext, useState, useEffect } from 'react';
import { getAuth, onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

type Role = 'USER' | 'DRIVER' | 'ADMIN' | null;

interface AuthContextType {
  user: User | null;
  loading: boolean;
  role: Role;
  setRole: (role: Role) => void;
  updateUserRole: (role: 'USER' | 'DRIVER' | 'ADMIN') => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  role: null,
  setRole: () => {},
  updateUserRole: async () => {},
  logout: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<Role>(null);

  const logout = async () => {
    setLoading(true);
    try {
      await getAuth().signOut();
    } catch (err) {
      console.warn("Firebase sign out failed", err);
    }
    setUser(null);
    setRole(null);
    localStorage.clear();
    sessionStorage.clear();
    setLoading(false);
  };

  useEffect(() => {
    if (!auth || !db) {
      setLoading(false);
      return;
    }
    
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        if (currentUser.email === 'gofastapps2026@gmail.com') {
          setRole('ADMIN');
          localStorage.setItem(`userRole_${currentUser.uid}`, 'ADMIN');
          setLoading(false);
        } else {
          let cachedRole = localStorage.getItem(`userRole_${currentUser.uid}`) as Role;
          if (cachedRole) {
            setRole(cachedRole);
            setLoading(false);
          } else {
            try {
              const fetchPromise = getDoc(doc(db, 'users', currentUser.uid));
              const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('offline')), 1500));
              const userDoc = await Promise.race([fetchPromise, timeoutPromise]) as any;
              
              if (userDoc.exists()) {
                const fetchedRole = userDoc.data().role as Role;
                if (fetchedRole) {
                  setRole(fetchedRole);
                  localStorage.setItem(`userRole_${currentUser.uid}`, fetchedRole);
                } else {
                  setRole(null);
                }
              } else {
                setRole(null);
              }
            } catch (err) {
              console.warn("Failed to fetch user role", err);
              setRole(null);
            }
            setLoading(false);
          }
        }
      } else {
        setRole(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const updateUserRole = async (newRole: 'USER' | 'DRIVER' | 'ADMIN') => {
    if (!user || !db) return;
    
    // Store locally immediately for instant feedback
    setRole(newRole);
    localStorage.setItem(`userRole_${user.uid}`, newRole);
    
    try {
      await setDoc(doc(db, 'users', user.uid), {
        name: user.displayName || 'Anonymous',
        email: user.email || '',
        photoURL: user.photoURL || '',
        role: newRole,
        createdAt: new Date().toISOString(),
        isOnline: true,
      }, { merge: true });
    } catch (err) {
      console.error("Failed to update role", err);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, role, setRole, updateUserRole, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

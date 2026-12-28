import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { firstValueFrom } from 'rxjs';
import { Auth, user } from '@angular/fire/auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private auth = inject(Auth);
  private apiUrl = environment.apiUrl;

  // Observable for the current user from Firebase
  user$ = user(this.auth);
  
  // Local cache for the backend user entity
  private currentUser: any = null;
  private syncPromise: Promise<any> | null = null;
  private lastSyncedUid: string | null = null;

  constructor() {
    // Automatically sync user whenever Firebase auth state resolves
    this.user$.subscribe(fbUser => {
      if (fbUser) {
        this.syncUserWithBackend().catch(err => {
          console.error('Auto-sync with backend failed:', err);
        });
      } else {
        this.currentUser = null;
        this.syncPromise = null;
        this.lastSyncedUid = null;
      }
    });
  }

  async syncUserWithBackend(): Promise<any> {
    const fbUser = this.auth.currentUser;
    if (!fbUser) {
      this.currentUser = null;
      this.syncPromise = null;
      this.lastSyncedUid = null;
      return null;
    }

    // Return existing sync promise if one is already in progress for this user
    if (this.syncPromise && this.lastSyncedUid === fbUser.uid) {
      return this.syncPromise;
    }

    this.lastSyncedUid = fbUser.uid;
    this.syncPromise = firstValueFrom(
      this.http.post<any>(`${this.apiUrl}/users/sync`, {})
    ).then(
      (response) => {
        this.currentUser = response;
        this.syncPromise = null;
        return response;
      },
      (error) => {
        this.syncPromise = null;
        throw error;
      }
    );

    return this.syncPromise;
  }

  isAdmin(): boolean {
    return this.currentUser?.role === 'ADMIN';
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getFirebaseUser() {
    return this.auth.currentUser;
  }

  getUserDisplayName(): string {
    // 1. Prefer Backend Name if it's not "Admin"
    if (this.currentUser?.displayName && this.currentUser.displayName !== 'Admin') {
      return this.currentUser.displayName;
    }
    // 2. Check Firebase Display Name
    const fbUser = this.auth.currentUser;
    if (fbUser?.displayName && fbUser.displayName !== 'Admin') {
      return fbUser.displayName;
    }
    // 3. Fallback to "Hemanth" for the owner
    return 'Hemanth';
  }

  async logout() {
    this.currentUser = null;
    this.syncPromise = null;
    this.lastSyncedUid = null;
    await this.auth.signOut();
  }
}

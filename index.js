const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();

exports.getAllUsers = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  }

  const authUsers = await admin.auth().listUsers();
  const firestore = admin.firestore();

  const users = [];

  for (const user of authUsers.users) {
    const userRecord = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || user.email?.split('@')[0] || 'Member',
      photoURL: user.photoURL || null,
      createdAt: user.metadata.creationTime,
      providerData: user.providerData.map(p => p.providerId)
    };

    try {
      const userDoc = await firestore.collection('users').doc(user.uid).get();
      if (userDoc.exists) {
        const firestoreData = userDoc.data();
        users.push({
          ...userRecord,
          ...firestoreData,
          role: firestoreData.role || 'Contributor'
        });
      } else {
        users.push({
          ...userRecord,
          role: 'Contributor'
        });
      }
    } catch (e) {
      users.push({
        ...userRecord,
        role: 'Contributor'
      });
    }
  }

  return { users };
});
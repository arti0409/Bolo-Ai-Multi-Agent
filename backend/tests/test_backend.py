import unittest
import os
import tempfile
import json
from unittest.mock import patch, MagicMock
from backend.database import (
    init_db, save_user_profile, get_user_profile, 
    add_conversation_message, get_conversations, 
    get_weak_spots, upsert_weak_spot, reset_db,
    get_connection
)

class TestDatabase(unittest.TestCase):
    def setUp(self):
        # Create a temporary database file
        self.db_fd, self.db_path = tempfile.mkstemp()
        init_db(self.db_path)

    def tearDown(self):
        # Close and remove the temporary database file
        os.close(self.db_fd)
        os.unlink(self.db_path)

    def test_user_profile(self):
        # Save a profile
        save_user_profile("Aditya", "Hindi", "Intermediate", "test_key_123", db_path=self.db_path)
        
        # Retrieve it
        profile = get_user_profile(db_path=self.db_path)
        self.assertIsNotNone(profile)
        self.assertEqual(profile['name'], "Aditya")
        self.assertEqual(profile['target_language'], "Hindi")
        self.assertEqual(profile['level'], "Intermediate")
        self.assertEqual(profile['api_key'], "test_key_123")

    def test_conversation_history(self):
        # Insert user message
        add_conversation_message("user", "Hello", db_path=self.db_path)
        
        # Insert tutor response
        add_conversation_message("tutor", "नमस्ते", translation="Hello", grammar_score=100, db_path=self.db_path)
        
        # Retrieve and check
        msgs = get_conversations(db_path=self.db_path)
        self.assertEqual(len(msgs), 2)
        self.assertEqual(msgs[0]['sender'], "user")
        self.assertEqual(msgs[0]['text'], "Hello")
        
        self.assertEqual(msgs[1]['sender'], "tutor")
        self.assertEqual(msgs[1]['text'], "नमस्ते")
        self.assertEqual(msgs[1]['translation'], "Hello")

    def test_weak_spots(self):
        # Upsert a new spot
        upsert_weak_spot("grammar", "verb-ending", "Mistake with masculine verb ending", mastery_delta=-15, db_path=self.db_path)
        
        spots = get_weak_spots(db_path=self.db_path)
        self.assertEqual(len(spots), 1)
        self.assertEqual(spots[0]['category'], "grammar")
        self.assertEqual(spots[0]['item'], "verb-ending")
        self.assertEqual(spots[0]['mastery_score'], 15) # Default 30 - delta 15
        
        # Upsert again (should update count and lower mastery)
        upsert_weak_spot("grammar", "verb-ending", "Another error", mastery_delta=-15, db_path=self.db_path)
        spots = get_weak_spots(db_path=self.db_path)
        self.assertEqual(len(spots), 1)
        self.assertEqual(spots[0]['review_count'], 2)
        self.assertEqual(spots[0]['mastery_score'], 0) # 15 - 15 = 0

class TestAPIAndLogic(unittest.TestCase):
    def setUp(self):
        # Set up a test Flask application
        from backend.app import app
        app.config['TESTING'] = True
        self.app = app.test_client()
        
        # Temporary DB path for app
        self.db_fd, self.db_path = tempfile.mkstemp()
        init_db(self.db_path)
        
        # Patch default database path inside database module
        self.db_patcher = patch('backend.database.DEFAULT_DB_PATH', self.db_path)
        self.db_patcher.start()

    def tearDown(self):
        self.db_patcher.stop()
        os.close(self.db_fd)
        os.unlink(self.db_path)

    def test_pronunciation_alignment(self):
        # Test expected vs actual matching endpoint
        payload = {
            "expected": "ami bhalo achi",
            "actual": "ami valo achi"
        }
        
        response = self.app.post('/api/practice-pronunciation', 
                                 data=json.dumps(payload),
                                 content_type='application/json')
        
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        
        # "ami" -> correct (100%), "bhalo" != "valo" (incorrect), "achi" -> correct
        # expected_words = ["ami", "bhalo", "achi"]
        # actual_words = ["ami", "valo", "achi"]
        # Word alignment check
        alignment = data['alignment']
        self.assertEqual(len(alignment), 3)
        self.assertEqual(alignment[0]['status'], 'correct') # ami
        self.assertEqual(alignment[1]['status'], 'incorrect') # bhalo
        self.assertEqual(alignment[2]['status'], 'correct') # achi
        self.assertEqual(data['score'], 66) # 2/3 correct

    def test_onboard_endpoint(self):
        payload = {
            "name": "Karan",
            "target_language": "Hindi",
            "level": "Intermediate",
            "api_key": "api_key_test"
        }
        
        response = self.app.post('/api/onboard',
                                 data=json.dumps(payload),
                                 content_type='application/json')
        
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertIn("welcome_message", data)

    @patch('backend.app.get_weak_spots')
    @patch('backend.app.get_user_profile')
    def test_quiz_questions_endpoint(self, mock_get_profile, mock_get_weak_spots):
        # 1. Fetch before onboarding (should fail since profile not set up)
        mock_get_profile.return_value = None
        response = self.app.get('/api/quiz-questions')
        data = json.loads(response.data)
        self.assertFalse(data['success'])

        # 2. Return a profile (onboarded)
        mock_get_profile.return_value = {
            "name": "Diego",
            "target_language": "Spanish",
            "level": "Beginner",
            "api_key": "api_key_test"
        }
        mock_get_weak_spots.return_value = []

        # 3. Retrieve questions
        response = self.app.get('/api/quiz-questions')
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertEqual(data['language'], "Spanish")
        self.assertEqual(data['level'], "Beginner")
        self.assertEqual(len(data['questions']), 5)

        # Check a question structure
        q = data['questions'][0]
        self.assertIn("question", q)
        self.assertIn("options", q)
        self.assertIn("correctIndex", q)
        self.assertIn("explanation", q)

    @patch('backend.app.get_user_profile')
    @patch('backend.app.save_user_profile')
    @patch('backend.app.reset_db')
    @patch('backend.app.add_conversation_message')
    def test_change_language_endpoint(self, mock_add_msg, mock_reset, mock_save_profile, mock_get_profile):
        mock_get_profile.return_value = {
            "name": "Diego",
            "target_language": "Spanish",
            "level": "Beginner",
            "api_key": "api_key_test"
        }

        payload = {
            "target_language": "German"
        }

        response = self.app.post('/api/change-language',
                                 data=json.dumps(payload),
                                 content_type='application/json')

        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertEqual(data['language'], "German")
        mock_reset.assert_called_once()
        mock_save_profile.assert_called_once_with("Diego", "German", "Beginner", "api_key_test")

    @patch('backend.app.get_user_profile')
    def test_peer_chat_endpoint(self, mock_get_profile):
        mock_get_profile.return_value = {
            "name": "Karan",
            "target_language": "Spanish",
            "level": "Beginner",
            "api_key": ""
        }
        
        payload = {
            "message": "Hola a todos",
            "language": "Spanish",
            "peer_name": "Sophie",
            "peer_level": "Intermediate",
            "peer_country": "France"
        }
        
        response = self.app.post('/api/peer-chat',
                                 data=json.dumps(payload),
                                 content_type='application/json')
                                 
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertEqual(data['peer_name'], "Sophie")
        self.assertIn("reply", data)
        self.assertIn("translation", data)

if __name__ == '__main__':
    unittest.main()

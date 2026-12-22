// Additional family-friendly multiple-choice questions for Diddly Squat.
// Adds 100 fresh questions, bringing the bank to 315.

export const MORE_QUESTIONS = [
  // General knowledge (10)
  { q: 'Which season comes right after winter?', correct: 'Spring', wrong: ['Summer', 'Autumn', 'Monsoon'] },
  { q: 'What is the currency of the United Kingdom?', correct: 'Pound sterling', wrong: ['Euro', 'US dollar', 'Swiss franc'] },
  { q: 'How many sides does a pentagon have?', correct: '5', wrong: ['6', '7', '8'] },
  { q: 'What is the tallest animal in the world?', correct: 'Giraffe', wrong: ['Elephant', 'Ostrich', 'Camel'] },
  { q: 'Which color do you get by mixing red and blue?', correct: 'Purple', wrong: ['Green', 'Orange', 'Yellow'] },
  { q: 'How many days are in September?', correct: '30', wrong: ['28', '29', '31'] },
  { q: 'Which planet is known as the Morning Star or Evening Star?', correct: 'Venus', wrong: ['Mars', 'Jupiter', 'Mercury'] },
  { q: 'Which holiday is known for decorated trees and gifts in December?', correct: 'Christmas', wrong: ['Halloween', 'Easter', 'Thanksgiving'] },
  { q: 'Which of these is a primary color of light?', correct: 'Red', wrong: ['Purple', 'Orange', 'Pink'] },
  { q: 'What is a shape with eight sides called?', correct: 'Octagon', wrong: ['Hexagon', 'Heptagon', 'Nonagon'] },

  // Science and nature (10)
  { q: 'Which planet is famous for its bright ring system?', correct: 'Saturn', wrong: ['Jupiter', 'Mars', 'Venus'] },
  { q: 'What is the main gas found in the Earth\'s atmosphere?', correct: 'Nitrogen', wrong: ['Oxygen', 'Carbon dioxide', 'Argon'] },
  { q: 'Which instrument is used to measure temperature?', correct: 'Thermometer', wrong: ['Barometer', 'Altimeter', 'Hygrometer'] },
  { q: 'Which force keeps the planets in orbit around the Sun?', correct: 'Gravity', wrong: ['Magnetism', 'Friction', 'Electricity'] },
  { q: 'What is the chemical symbol for sodium?', correct: 'Na', wrong: ['So', 'Sd', 'N'] },
  { q: 'What type of animal is a frog?', correct: 'Amphibian', wrong: ['Reptile', 'Mammal', 'Fish'] },
  { q: 'Which body system includes the heart and blood vessels?', correct: 'Circulatory system', wrong: ['Digestive system', 'Respiratory system', 'Nervous system'] },
  { q: 'What is the process by which plants make food using sunlight?', correct: 'Photosynthesis', wrong: ['Respiration', 'Digestion', 'Evaporation'] },
  { q: 'Which planet is generally considered the coldest in our solar system?', correct: 'Neptune', wrong: ['Uranus', 'Saturn', 'Mars'] },
  { q: 'Which particle has a negative electric charge?', correct: 'Electron', wrong: ['Proton', 'Neutron', 'Photon'] },

  // Geography (10)
  { q: 'Which river flows through Paris?', correct: 'Seine', wrong: ['Thames', 'Danube', 'Rhine'] },
  { q: 'Which country has the city of Barcelona?', correct: 'Spain', wrong: ['Portugal', 'France', 'Italy'] },
  { q: 'What is the capital of Ireland?', correct: 'Dublin', wrong: ['Belfast', 'Cork', 'Galway'] },
  { q: 'Which mountain range runs along the west coast of South America?', correct: 'Andes', wrong: ['Rockies', 'Alps', 'Himalayas'] },
  { q: 'Which country is located directly south of the United States?', correct: 'Mexico', wrong: ['Canada', 'Brazil', 'Cuba'] },
  { q: 'What is the largest lake in Africa?', correct: 'Lake Victoria', wrong: ['Lake Tanganyika', 'Lake Malawi', 'Lake Chad'] },
  { q: 'Which US state is famous for Hollywood?', correct: 'California', wrong: ['Florida', 'New York', 'Texas'] },
  { q: 'Which desert is located along the west coast of South America?', correct: 'Atacama', wrong: ['Sahara', 'Gobi', 'Kalahari'] },
  { q: 'Which city is the capital of the United Kingdom?', correct: 'London', wrong: ['Manchester', 'Edinburgh', 'Cardiff'] },
  { q: 'Which continent is the South Pole located on?', correct: 'Antarctica', wrong: ['Africa', 'Asia', 'Australia'] },

  // History (10)
  { q: 'Who was the famous nurse known as the Lady with the Lamp?', correct: 'Florence Nightingale', wrong: ['Marie Curie', 'Clara Barton', 'Ada Lovelace'] },
  { q: 'Which ancient civilization built the pyramids at Giza?', correct: 'Ancient Egyptians', wrong: ['Romans', 'Greeks', 'Mayans'] },
  { q: 'Who was the first Emperor of Rome?', correct: 'Augustus', wrong: ['Julius Caesar', 'Nero', 'Constantine'] },
  { q: 'Which queen ruled Britain for 63 years in the 1800s?', correct: 'Queen Victoria', wrong: ['Queen Elizabeth I', 'Queen Mary I', 'Queen Anne'] },
  { q: 'What was the name of the wall that divided Berlin until 1989?', correct: 'The Berlin Wall', wrong: ['The Great Wall', 'Hadrian\'s Wall', 'The Wailing Wall'] },
  { q: 'Which ship sank on its maiden voyage in 1912?', correct: 'Titanic', wrong: ['Lusitania', 'Mayflower', 'Bismarck'] },
  { q: 'Who painted the Mona Lisa?', correct: 'Leonardo da Vinci', wrong: ['Michelangelo', 'Vincent van Gogh', 'Pablo Picasso'] },
  { q: 'Which ancient wonder was a giant statue in Greece?', correct: 'Colossus of Rhodes', wrong: ['Statue of Zeus', 'Lighthouse of Alexandria', 'Hanging Gardens'] },
  { q: 'Who developed the theory of general relativity?', correct: 'Albert Einstein', wrong: ['Isaac Newton', 'Niels Bohr', 'Galileo Galilei'] },
  { q: 'What was the name of the ship that brought the Pilgrims to America in 1620?', correct: 'Mayflower', wrong: ['Santa Maria', 'Titanic', 'Endeavour'] },

  // Movies, TV and music (10)
  { q: 'Which movie features a young lion named Simba?', correct: 'The Lion King', wrong: ['Madagascar', 'Finding Nemo', 'Kung Fu Panda'] },
  { q: 'Which band was formed by John Lennon, Paul McCartney, George Harrison and Ringo Starr?', correct: 'The Beatles', wrong: ['The Rolling Stones', 'Queen', 'Pink Floyd'] },
  { q: 'Which movie features a toy cowboy named Woody?', correct: 'Toy Story', wrong: ['Cars', 'Shrek', 'Frozen'] },
  { q: 'Which film series is set at Hogwarts School?', correct: 'Harry Potter', wrong: ['The Lord of the Rings', 'Narnia', 'Percy Jackson'] },
  { q: 'Which artist painted "The Starry Night"?', correct: 'Vincent van Gogh', wrong: ['Claude Monet', 'Pablo Picasso', 'Leonardo da Vinci'] },
  { q: 'What type of dance is performed in a tutu?', correct: 'Ballet', wrong: ['Tap', 'Jazz', 'Breakdance'] },
  { q: 'Which musical instrument has strings and is usually played with a bow?', correct: 'Violin', wrong: ['Trumpet', 'Flute', 'Clarinet'] },
  { q: 'Which animated film is about a rat who wants to be a chef?', correct: 'Ratatouille', wrong: ['Wall-E', 'Up', 'Brave'] },
  { q: 'Which movie is about a clownfish searching for his son?', correct: 'Finding Nemo', wrong: ['Shark Tale', 'The Little Mermaid', 'Moana'] },
  { q: 'Which film franchise features the character Darth Vader?', correct: 'Star Wars', wrong: ['Star Trek', 'Doctor Who', 'The Matrix'] },

  // Food and drink (10)
  { q: 'Which fruit is known for having a crown of spiky leaves?', correct: 'Pineapple', wrong: ['Banana', 'Mango', 'Kiwi'] },
  { q: 'What grain is used to make traditional pasta?', correct: 'Wheat', wrong: ['Rice', 'Corn', 'Barley'] },
  { q: 'What is the main ingredient in pesto?', correct: 'Basil', wrong: ['Parsley', 'Spinach', 'Mint'] },
  { q: 'Which vegetable is orange and rich in beta-carotene?', correct: 'Carrot', wrong: ['Broccoli', 'Cabbage', 'Pea'] },
  { q: 'What kind of food is cheddar?', correct: 'Cheese', wrong: ['Bread', 'Pasta', 'Soup'] },
  { q: 'Which fruit has a large stone in the middle and is often dried as a prune?', correct: 'Plum', wrong: ['Cherry', 'Apple', 'Grape'] },
  { q: 'What is sushi traditionally wrapped in?', correct: 'Seaweed', wrong: ['Lettuce', 'Rice paper', 'Cabbage'] },
  { q: 'Which spice comes from the bark of a tree?', correct: 'Cinnamon', wrong: ['Cumin', 'Paprika', 'Turmeric'] },
  { q: 'Which country is pizza most commonly associated with?', correct: 'Italy', wrong: ['Greece', 'France', 'Mexico'] },
  { q: 'What is the main ingredient in hummus?', correct: 'Chickpeas', wrong: ['Lentils', 'Kidney beans', 'White beans'] },

  // Sports (10)
  { q: 'In which sport do players try to hit a shuttlecock over a net?', correct: 'Badminton', wrong: ['Tennis', 'Volleyball', 'Table tennis'] },
  { q: 'In which sport is the term "love" used for a score of zero?', correct: 'Tennis', wrong: ['Golf', 'Cricket', 'Hockey'] },
  { q: 'Which sport uses a bat, gloves and bases?', correct: 'Baseball', wrong: ['Soccer', 'Hockey', 'Golf'] },
  { q: 'What color card signals a sending-off in soccer?', correct: 'Red', wrong: ['Yellow', 'Blue', 'White'] },
  { q: 'In which sport do competitors race through a swimming pool in lanes?', correct: 'Swimming', wrong: ['Diving', 'Water polo', 'Synchronized diving'] },
  { q: 'How many sets must a player win to win a best-of-five tennis match?', correct: '3', wrong: ['2', '4', '5'] },
  { q: 'Which sport is played on a frozen rink with sticks and a puck?', correct: 'Ice hockey', wrong: ['Cricket', 'Lacrosse', 'Polo'] },
  { q: 'What is the traditional national sport of Japan?', correct: 'Sumo', wrong: ['Judo', 'Karate', 'Baseball'] },
  { q: 'In golf, what is the term for one stroke under par?', correct: 'Birdie', wrong: ['Eagle', 'Bogey', 'Albatross'] },
  { q: 'Which tennis tournament is played in Paris on clay?', correct: 'French Open', wrong: ['Wimbledon', 'US Open', 'Australian Open'] },

  // Words, books and language (10)
  { q: 'Who wrote the novel "Pride and Prejudice"?', correct: 'Jane Austen', wrong: ['Charlotte Bronte', 'Mary Shelley', 'Louisa May Alcott'] },
  { q: 'What is a synonym for "happy"?', correct: 'Joyful', wrong: ['Angry', 'Tired', 'Brave'] },
  { q: 'Which word describes a person who loves books?', correct: 'Bibliophile', wrong: ['Philanthropist', 'Astronomer', 'Architect'] },
  { q: 'What is the plural of "child"?', correct: 'Children', wrong: ['Childs', 'Childes', 'Childrens'] },
  { q: 'Which literary character is a detective created by Arthur Conan Doyle?', correct: 'Sherlock Holmes', wrong: ['Hercule Poirot', 'Miss Marple', 'James Bond'] },
  { q: 'What is a word that describes a word with the opposite meaning?', correct: 'Antonym', wrong: ['Synonym', 'Homonym', 'Acronym'] },
  { q: 'How many vowels are there in the English alphabet?', correct: '5', wrong: ['4', '6', '7'] },
  { q: 'What is a word that reads the same forward and backward called?', correct: 'Palindrome', wrong: ['Synonym', 'Anagram', 'Metaphor'] },
  { q: 'Who wrote "The Very Hungry Caterpillar"?', correct: 'Eric Carle', wrong: ['Roald Dahl', 'Dr. Seuss', 'Beatrix Potter'] },
  { q: 'What punctuation mark ends a question?', correct: 'Question mark', wrong: ['Period', 'Exclamation mark', 'Comma'] },

  // Technology (10)
  { q: 'What does "GPS" stand for?', correct: 'Global Positioning System', wrong: ['General Purpose Software', 'Global Phone Service', 'Guided Path Sensor'] },
  { q: 'Which device stores data on a spinning magnetic disk?', correct: 'Hard drive', wrong: ['USB flash drive', 'RAM', 'Monitor'] },
  { q: 'What is the common name for a wireless internet connection?', correct: 'Wi-Fi', wrong: ['Bluetooth', 'GPS', 'HDMI'] },
  { q: 'Which company created the Android operating system?', correct: 'Google', wrong: ['Apple', 'Microsoft', 'Sony'] },
  { q: 'What does "HTML" stand for?', correct: 'HyperText Markup Language', wrong: ['High Tech Modern Language', 'Home Tool Markup Language', 'Hyperlink Text Management Language'] },
  { q: 'Which key on a keyboard deletes the character to the left of the cursor?', correct: 'Backspace', wrong: ['Escape', 'Tab', 'Caps Lock'] },
  { q: 'What is malicious software that demands payment to unlock files called?', correct: 'Ransomware', wrong: ['Freeware', 'Shareware', 'Firmware'] },
  { q: 'What does "RAM" stand for?', correct: 'Random Access Memory', wrong: ['Read Access Memory', 'Rapid Application Memory', 'Runtime Access Module'] },
  { q: 'Which of these is a popular programming language named after a snake?', correct: 'Python', wrong: ['Java', 'C-sharp', 'Ruby'] },
  { q: 'What is the smallest unit of digital information?', correct: 'Bit', wrong: ['Byte', 'Pixel', 'Megabyte'] },

  // Animals (10)
  { q: 'Which animal is known as the ship of the desert?', correct: 'Camel', wrong: ['Horse', 'Llama', 'Donkey'] },
  { q: 'What is a group of ants called?', correct: 'A colony', wrong: ['A flock', 'A herd', 'A pack'] },
  { q: 'Which mammal lays eggs?', correct: 'Platypus', wrong: ['Dolphin', 'Bat', 'Kangaroo'] },
  { q: 'What is the largest species of shark?', correct: 'Whale shark', wrong: ['Great white shark', 'Tiger shark', 'Hammerhead shark'] },
  { q: 'Which insect can carry objects many times its own weight?', correct: 'Ant', wrong: ['Butterfly', 'Mosquito', 'Dragonfly'] },
  { q: 'What is the fastest fish in the ocean?', correct: 'Sailfish', wrong: ['Shark', 'Dolphin', 'Tuna'] },
  { q: 'Which animal has a pouch for carrying its young?', correct: 'Kangaroo', wrong: ['Koala', 'Panda', 'Tiger'] },
  { q: 'What do you call a baby goat?', correct: 'Kid', wrong: ['Calf', 'Lamb', 'Foal'] },
  { q: 'Which bird is the national symbol of the United States?', correct: 'Bald eagle', wrong: ['Golden eagle', 'Osprey', 'Falcon'] },
  { q: 'Which animal can sleep standing up and is often used for riding?', correct: 'Horse', wrong: ['Cow', 'Pig', 'Sheep'] }
]

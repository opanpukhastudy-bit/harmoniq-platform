export function seed(db) {
    const names =
        'Clark,Debby,Max,Naomi,Andrii,Emma,Tony,Tailor,Paula Perez,Jin Gray,Ella Mason,Ivan Lake,Kai Fox,Alice North,James Wood,Will Day,Nina West,Jules Roy,Mia Ray,Uma Silva,Henry Chen,David Moss'.split(
            ',',
        );
    const stories = [
        [
            'When Anxiety Feels Like a Room With No Doors',
            'A deeply personal reflection on living with generalized anxiety and the small rituals that help reclaim control, one breath at a time.',
            'On a crowded train I used to count the stops. Now I watch for the first glimpse of the river and name the colours I see. It is a small way of finding a familiar place on a difficult morning.',
        ],
        [
            'The Quiet Power of Doing Nothing',
            "In a culture obsessed with productivity, embracing rest can be an act of resistance — and healing. Here's why your nervous system needs it.",
            'I started by leaving my phone inside when I went out to the garden. For the first few afternoons, I kept reaching for an empty pocket. Then I began to notice how the light moved across the wall.',
        ],
        [
            'Mindful Mornings: 5-Minute Rituals for Calm',
            'Simple practices that can gently shift your mood and focus before the day begins.',
            'Open a window. Spend a minute listening before you pick up your phone. As you make your first drink, choose one thing you want to make time for today. Write it down somewhere you will see it at lunch.',
        ],
        [
            'The quiet craft of making bowls',
            'My teacher sliced my first bowl in half. The base was three times thicker than the rim. From the outside it looked perfectly balanced.',
            'Now I sacrifice one bowl from every batch. The cross section teaches my hands what my eyes keep missing.',
        ],
        [
            'A bench with a view',
            'I spent a month sitting on the same bench at the same hour. At first I saw the lake. By the third week I could tell which boats belonged to the early shift.',
            'Choose a place close enough to visit on an ordinary day. The point is to notice what changes when you stop changing the view.',
        ],
        [
            'Lemons on a city balcony',
            'The lemon tree arrived in a pot small enough to carry on the bus. We found a sunny corner and gave it more attention than it needed.',
            'When the first two lemons ripened, we made one small jar of curd and took it downstairs to the neighbour who had watered it all summer.',
        ],
        [
            'Letters for the long way home',
            'On the last train north I wrote a letter to my old flatmate. The details I wanted to share were small enough to fit on the back of a ticket.',
            'I still keep stamps inside my journal. Having everything ready makes the distance between thinking of someone and writing to them much shorter.',
        ],
        [
            'How to draw a coastline',
            'Start with the spaces between the rocks. Draw the water as if it were the solid object and let the shore emerge around it.',
            'Try the same exercise at a different hour. Keep the two sketches side by side and mark the places where the waves changed shape.',
        ],
        [
            'Take a friend outside',
            'My friend wanted to hike but had never read a trail map. We chose a short loop with a cafe halfway around and a bus stop at either end.',
            'We took turns choosing the next turn. By the time we reached the cafe she was already planning a longer walk for the following weekend.',
        ],
        [
            'The shared studio shelf',
            'Everyone in our studio can leave a test piece on the long shelf near the door. A pencil note underneath records the clay, glaze and firing temperature.',
            'After six months the shelf became our most useful reference book. A failed experiment in blue became the starting point for a whole set of tiles.',
        ],
        [
            'An hour without headphones',
            'I took off my headphones on the ferry and heard a bell I had never noticed before. A deckhand rang it twice just before we pulled away.',
            'On the return trip I listened for the bell. Instead I caught the sound of the ramp lifting and a child counting gulls in two languages.',
        ],
        [
            'Cooking from a single branch',
            'We had a handful of leaves and one ripe lemon. I used the zest in bread dough and cut the fruit into thin slices for the table.',
            'At dinner we wrote the recipe on a paper bag. It lives in the kitchen drawer alongside a dozen other ideas for the next harvest.',
        ],
    ];

    db.exec('BEGIN');

    names.forEach((n, i) =>
        db
            .prepare('INSERT INTO users(name,email,avatar) VALUES(?,?,?)')
            .run(n, i + '@example.invalid', '/' + (12 + ([4, 2, 3, 0, 1, 2, 4, 5][i] ?? i % 6)) + '.webp'),
    );

    stories.forEach(([t, a, b], i) => {
        db.prepare('INSERT INTO articles(author,title,body,image,date) VALUES(?,?,?,?,?)').run(
            i + 1,
            t,
            a + '\n\n' + b,
            '/' + i + '.webp',
            '2026-10-' + (28 - i),
        );

        for (let j = 0; j < 6 - i; j++) {
            db.prepare('INSERT INTO bookmarks VALUES(?,?)').run(22 - j, i + 1);
        }
    });

    db.exec('COMMIT');
}

package ro.stefan.workoutjournal;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// No outer test transaction. Each HTTP request must observe real PostgreSQL commits.
@SpringBootTest
class ConcurrentJournalTests {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    MockMvc http;
    long owner;
    long exercise;

    @BeforeEach void setup() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
        owner = db.queryForObject("INSERT INTO accounts(username,password_hash) VALUES (?,?) RETURNING id",
                Long.class, UUID.randomUUID().toString(), "test");
        exercise = db.queryForObject("INSERT INTO exercises(owner_id,name) VALUES (?, 'Bench') RETURNING id",
                Long.class, owner);
    }

    @AfterEach void cleanup() {
        db.update("DELETE FROM workouts WHERE owner_id=?", owner);
        db.update("DELETE FROM routine_exercises WHERE routine_id IN (SELECT id FROM routines WHERE owner_id=?)", owner);
        db.update("DELETE FROM routines WHERE owner_id=?", owner);
        db.update("DELETE FROM exercises WHERE owner_id=?", owner);
        db.update("DELETE FROM accounts WHERE id=?", owner);
    }

    MockHttpSession session() {
        var session = new MockHttpSession();
        session.setAttribute("user", owner);
        return session;
    }

    String data(int reps) {
        return """
                {"name":"Upper A","entries":[{"exerciseId":%d,"name":"Bench","mode":"bar","bar":20,
                "note":"","sets":[{"weight":15,"reps":%d,"done":true}]}]}
                """.formatted(exercise, reps);
    }

    String start() throws Exception {
        return http.perform(post("/api/workouts").session(session()).contentType("application/json").content(data(5)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.revision").value(0))
                .andReturn().getResponse().getHeader("Location");
    }

    int putData(String url, int reps) throws Exception {
        return http.perform(put(url).session(session()).contentType("application/json").content(data(reps)))
                .andReturn().getResponse().getStatus();
    }

    List<Integer> race(Callable<Integer> first, Callable<Integer> second) throws Exception {
        var barrier = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(() -> { barrier.await(5, TimeUnit.SECONDS); return first.call(); });
            var b = pool.submit(() -> { barrier.await(5, TimeUnit.SECONDS); return second.call(); });
            return List.of(a.get(10, TimeUnit.SECONDS), b.get(10, TimeUnit.SECONDS)).stream().sorted().toList();
        }
    }

    @Test void simultaneousRetriesAndLostFinishResponse() throws Exception {
        String path = start();
        String save = path + "?revision=0&finish=false";
        assertEquals(List.of(200, 200), race(() -> putData(save, 6), () -> putData(save, 6)));
        assertEquals(409, putData(save.replace("false","true"), 6));
        assertEquals(409, putData(save, 7));
        String finish = path + "?revision=1&finish=true";
        assertEquals(200, putData(finish, 7));
        String finished = http.perform(get(path).session(session())).andExpect(jsonPath("$.revision").value(2))
                .andExpect(jsonPath("$.finished").isNotEmpty()).andReturn().getResponse().getContentAsString();
        assertEquals(200, putData(finish, 7));
        assertEquals(409, putData(save, 6));
        http.perform(delete(path + "?revision=2").session(session())).andExpect(status().isConflict());
        http.perform(get(path).session(session())).andExpect(content().string(finished));
    }

    @Test void concurrentEditorsNeverOverwriteOneAnother() throws Exception {
        String path = start();
        String save = path + "?revision=0&finish=false";
        assertEquals(List.of(200, 409), race(() -> putData(save, 6), () -> putData(save, 7)));
        http.perform(delete(path + "?revision=0").session(session())).andExpect(status().isConflict());
        http.perform(get(path).session(session())).andExpect(jsonPath("$.revision").value(1));
        http.perform(delete(path + "?revision=1").session(session())).andExpect(status().isOk());
        http.perform(get(path).session(session())).andExpect(status().isNotFound());
    }

    @Test void onlyOneActiveWorkout() throws Exception {
        Callable<Integer> begin = () -> http.perform(post("/api/workouts").session(session())
                .contentType("application/json").content(data(5))).andReturn().getResponse().getStatus();
        assertEquals(List.of(201, 409), race(begin, begin));
    }

    @Test void failedPlanReplacementRollsBackNameAndOrderedExercises() throws Exception {
        long other = db.queryForObject("INSERT INTO exercises(owner_id,name) VALUES (?, 'Row') RETURNING id",
                Long.class, owner);
        var ids = List.of(exercise, other, exercise);
        var response = http.perform(post("/api/routines").session(session()).contentType("application/json")
                .content("{\"name\":\"A\",\"exercises\":" + ids + "}")).andExpect(status().isCreated())
                .andReturn().getResponse();
        String url = "/api/routines/" + json.readTree(response.getContentAsString()).get("id").asLong();
        http.perform(put(url).session(session()).contentType("application/json")
                .content("{\"name\":\"B\",\"exercises\":[" + exercise + ",9223372036854775807]}"))
                .andExpect(status().isConflict());
        http.perform(get(url).session(session())).andExpect(jsonPath("$.name").value("A"));
        http.perform(get(url + "/exercises").session(session())).andExpect(content().json(ids.toString()));
        http.perform(put(url).session(session()).contentType("application/json")
                .content("{\"name\":\"B\",\"exercises\":[" + other + "]}")).andExpect(status().isOk());
        http.perform(get(url).session(session())).andExpect(jsonPath("$.name").value("B"));
        http.perform(get(url + "/exercises").session(session())).andExpect(content().json("[" + other + "]"));
    }
}

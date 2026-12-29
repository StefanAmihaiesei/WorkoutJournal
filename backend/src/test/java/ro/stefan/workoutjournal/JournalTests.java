package ro.stefan.workoutjournal;

import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class JournalTests {
    @Autowired WebApplicationContext context;
    @Autowired ObjectMapper mapper;
    MockMvc http;

    @BeforeEach void setup() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    MockHttpSession register() throws Exception {
        String body = """
            {"username":"%s","password":"testing-only-123"}
            """.formatted(UUID.randomUUID());
        return (MockHttpSession) http.perform(post("/api/account/register").contentType("application/json").content(body))
            .andExpect(status().isOk()).andReturn().getRequest().getSession();
    }

    @Test void ownerOnly() throws Exception {
        http.perform(get("/api/routines")).andExpect(status().isUnauthorized());
        var owner = register();
        var other = register();
        String body = http.perform(post("/api/routines").session(owner).contentType("application/json").content("{\"name\":\"Test\"}"))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String url = "/api/routines/" + mapper.readTree(body).get("id").asLong();
        http.perform(get(url).session(other)).andExpect(status().isNotFound());
        http.perform(delete(url).session(other)).andExpect(status().isNotFound());
        http.perform(get(url).session(owner)).andExpect(status().isOk());
    }

    @Test void completedSessionIsImmutable() throws Exception {
        var owner = register();
        String ex = http.perform(get("/api/exercises").session(owner)).andReturn().getResponse().getContentAsString();
        long id = mapper.readTree(ex).get(0).get("id").asLong();
        String draft = """
            {"name":"Test","entries":[{"exerciseId":%d,"name":"Bench Press","mode":"bar","bar":20,
            "note":"","sets":[{"weight":15,"reps":10,"done":false}]}]}
            """.formatted(id);
        String url = "/api/workouts";
        http.perform(post(url).session(owner).contentType("application/json").content(draft)).andExpect(status().isCreated());
        String result = http.perform(get(url).session(owner)).andReturn().getResponse().getContentAsString();
        String finish = url+"/"+mapper.readTree(result).get(0).get("id").asLong()+"?revision=0&finish=true";
        http.perform(put(finish).session(owner).contentType("application/json").content(draft)).andExpect(status().isBadRequest());
        String confirmed = draft.replace("false","true");
        http.perform(put(finish).session(owner).contentType("application/json").content(confirmed)).andExpect(status().isOk());
        http.perform(put(finish.replace("revision=0","revision=1")).session(owner).contentType("application/json").content(confirmed)).andExpect(status().isConflict());
        assertEquals("[]",http.perform(get(url).session(register())).andReturn().getResponse().getContentAsString());
    }

    @Test void registrationLoginAndLogout() throws Exception {
        String username = "Student-" + UUID.randomUUID().toString().substring(0, 12);
        String credentials = """
                {"username":"%s","password":"testing-only-123"}
                """.formatted(username);
        String path = "/api/account";
        http.perform(post(path + "/register").contentType("application/json")
                .content(credentials.replace("}", ",\"code\":\"" + UUID.randomUUID() + "\"}")))
                .andExpect(status().isForbidden());
        var session = (MockHttpSession) http.perform(post(path + "/register").contentType("application/json")
                .content(credentials)).andExpect(status().isOk()).andReturn().getRequest().getSession();
        http.perform(get(path).session(session)).andExpect(content().string(username.toLowerCase()));
        http.perform(post(path + "/register").contentType("application/json").content(credentials.toLowerCase()))
                .andExpect(status().isConflict());
        http.perform(post(path + "/logout").session(session)).andExpect(status().isOk());
        assertTrue(session.isInvalid());
        http.perform(post(path + "/login").contentType("application/json").content(credentials.replace("testing-only-123", "wrong-password")))
                .andExpect(status().isUnauthorized());
        var login = (MockHttpSession) http.perform(post(path + "/login").contentType("application/json")
                .content(credentials.toLowerCase())).andExpect(status().isOk()).andReturn().getRequest().getSession();
        http.perform(get(path).session(login)).andExpect(content().string(username.toLowerCase()));
        http.perform(post(path + "/logout").session(login).header("Sec-Fetch-Site", "cross-site"))
                .andExpect(status().isForbidden());
        assertFalse(login.isInvalid());
    }

    @Test void progressAndExportUseOnlyTheCurrentJournal() throws Exception {
        var owner = register();
        var other = register();
        String export = "/api/account/export";
        http.perform(get(export)).andExpect(status().isUnauthorized());
        var initial = http.perform(get(export).session(owner)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().exists("Content-Disposition"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.exercises[0].ownerId").doesNotExist())
                .andExpect(jsonPath("$.exercises.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(280)))
                .andExpect(jsonPath("$.routines.length()").value(4))
                .andExpect(jsonPath("$.routines[0].name").value("Upper A"))
                .andReturn().getResponse();
        var journal = mapper.readTree(initial.getContentAsString());
        long exercise = journal.get("exercises").get(0).get("id").asLong();
        long routine = journal.get("routines").get(0).get("id").asLong();
        String progress = "/api/exercises/" + exercise + "/progress";
        String plan = "/api/routines/" + routine;
        http.perform(put(plan).session(owner).contentType("application/json")
                .content("{\"id\":" + routine + ",\"name\":\"Upper\",\"exercises\":[" + exercise + "]}"))
                .andExpect(status().isOk());
        String snapshot = """
                {"name":"Upper","entries":[
                {"exerciseId":%1$d,"name":"Bench Press","mode":"bar","bar":20,"note":"test",
                "sets":[{"weight":15,"reps":10,"done":true},{"weight":90,"reps":1,"done":false}]},
                {"exerciseId":%1$d,"name":"Bench Press","mode":"bar","bar":15,"note":"",
                "sets":[{"weight":17.5,"reps":12,"done":true},{"weight":5,"reps":20,"done":true}]},
                {"exerciseId":%1$d,"name":"Bench Press","mode":"side","bar":20,"note":"",
                "sets":[{"weight":22.5,"reps":8,"done":true}]}]}
                """.formatted(exercise);
        http.perform(post("/api/workouts").session(other).contentType("application/json").content(snapshot))
                .andExpect(status().isBadRequest());
        String path = http.perform(post("/api/workouts").session(owner).contentType("application/json").content(snapshot))
                .andExpect(status().isCreated()).andReturn().getResponse().getHeader("Location");
        http.perform(get(path).session(other)).andExpect(status().isNotFound());
        http.perform(get(progress).session(other)).andExpect(status().isNotFound());
        http.perform(get(progress).session(owner)).andExpect(content().json("[]"));
        http.perform(get(export).session(owner)).andExpect(jsonPath("$.routines[0].exercises[0]").value(exercise))
                .andExpect(jsonPath("$.workouts[0].revision").value(0));
        http.perform(put(path + "?revision=0&finish=true").session(owner).contentType("application/json").content(snapshot))
                .andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
        http.perform(delete(plan).session(owner)).andExpect(status().isOk());
        http.perform(get(progress).session(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].mode").value("bar"))
                .andExpect(jsonPath("$[0].bestWeight").value(50))
                .andExpect(jsonPath("$[0].repsAtBestWeight").value(12))
                .andExpect(jsonPath("$[0].sets").value(3))
                .andExpect(jsonPath("$[0].totalReps").value(42))
                .andExpect(jsonPath("$[1].mode").value("side"))
                .andExpect(jsonPath("$[1].bestWeight").value(22.5));
        http.perform(get(export).session(owner)).andExpect(jsonPath("$.workouts[0].data.entries[0].note").value("test"));
        http.perform(get(export).session(other)).andExpect(jsonPath("$.workouts").isEmpty());
    }

    @Test void invalidInputsDoNotStartWorkouts() throws Exception {
        var owner = register();
        var exercises = http.perform(get("/api/exercises").session(owner)).andReturn().getResponse();
        long id = mapper.readTree(exercises.getContentAsString()).get(0).get("id").asLong();
        String data = """
                {"name":"Test","entries":[{"exerciseId":%d,"name":"Bench Press","mode":"bar","bar":20,
                "note":"","sets":[{"weight":15,"reps":10,"done":true}]}]}
                """.formatted(id);
        for (String invalid : java.util.List.of(data.replace(":20,", ":1000,"), data.replace(":20,", ":null,"),
                data.replace(":10,", ":10.1,"), data.replace(":15,", ":null,"), data.replace(":15,", ":-1,"),
                data.replace("true", "null"), data.replace("Bench Press", "Squat"),
                data.replace("\"mode\":\"bar\"", "\"mode\":1"))) {
            http.perform(post("/api/workouts").session(owner).contentType("application/json").content(invalid))
                    .andExpect(status().isBadRequest());
        }
        http.perform(get("/api/workouts").session(owner)).andExpect(content().json("[]"));
    }

    @Autowired ro.stefan.workoutjournal.repository.ExerciseCatalog catalog;

    @Test void existingCatalogKeepsIdsAndCustomExercisesAcrossRefreshes() throws Exception {
        var owner = register();
        var id = (Long) owner.getAttribute("user");
        http.perform(post("/api/exercises").session(owner).contentType("application/json")
                .content("{\"name\":\"Custom lift\"}")).andExpect(status().isCreated());
        var before = http.perform(get("/api/exercises").session(owner))
                .andExpect(jsonPath("$[0].group").value("Piept"))
                .andExpect(jsonPath("$[-1].group").value("Personale")).andReturn().getResponse().getContentAsString();
        catalog.populate(id);
        var after = http.perform(get("/api/exercises").session(owner)).andReturn().getResponse().getContentAsString();
        assertEquals(before, after);
        long exercise = mapper.readTree(before).get(0).get("id").asLong();
        String url = "/api/exercises/" + exercise + "/analysis?mode=bar";
        http.perform(post(url).session(owner)).andExpect(status().isNotFound());
        http.perform(post(url).session(register())).andExpect(status().isNotFound());
    }
}

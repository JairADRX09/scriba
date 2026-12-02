use super::*;
use crate::{
    ollama::{LocalProvider, Ollama},
    persistence::Draft,
    temporal::NewCheckpoint,
};

fn fixture() -> (tempfile::TempDir, Store, Uuid, Uuid, Uuid) {
    let directory = tempfile::tempdir().unwrap();
    let store = Store::new(directory.path().join("app")).unwrap();
    let view = store.create("Veren", None, None).unwrap();
    let world = view.summary.id;
    let alder = store
        .new_resource(world, ResourceKind::Character, "Aldren", None)
        .unwrap()
        .id;
    store
        .new_resource(world, ResourceKind::Character, "Elira", None)
        .unwrap();
    store
        .new_resource(world, ResourceKind::Place, "Arven", None)
        .unwrap();
    (directory, store, world, view.documents[0].id, alder)
}

fn freeze(store: &Store, world: Uuid, document: Uuid, version: i64, text: &str) -> (Uuid, Input) {
    let checkpoint = Uuid::new_v4();
    let body = json!({"type":"doc","content":[{"type":"paragraph","attrs":{"id":"paragraph-1"},
        "content":[{"type":"text","text":text}]}]});
    store
        .save_draft(
            world,
            Draft {
                document_id: document,
                expected_version: version,
                title: "Capítulo".to_owned(),
                body,
                selection: Default::default(),
            },
        )
        .unwrap();
    store
        .create_checkpoint(
            world,
            NewCheckpoint {
                request_id: checkpoint,
                title: format!("CP-00{}", version + 1),
                date: None,
                events: vec![],
                chapter_id: Some(document),
                resource_ids: Vec::new(),
            },
        )
        .unwrap();
    let input = store.with_world(world, |database, _| {
        let job: String = database.query_row(
            "SELECT j.id FROM analysis_jobs j JOIN checkpoint_revisions r ON r.id=j.checkpoint_revision_id
             WHERE r.checkpoint_id=?1",
            [checkpoint.to_string()], |row| row.get(0),
        )?;
        database.execute("UPDATE analysis_jobs SET status='running' WHERE id=?1", [&job])?;
        load_input(database, &job)
    }).unwrap();
    (checkpoint, input)
}

#[test]
fn death_and_return_preserve_canon_until_the_author_resolves_the_issue() {
    let (_directory, store, world, chapter, alder) = fixture();
    let death = "Aldren murió al amanecer.";
    let alive = "Aldren, vivo, entró en el consejo de Arven y ordenó abrir las puertas.";
    for (index, (value, quote)) in [("dead", death), ("alive", alive)].into_iter().enumerate() {
        let (_, input) = freeze(&store, world, chapter, index as i64, quote);
        let (batches, _) = input.batches();
        let output = json!({"schema_version":1, "facts":[{"resource_id":alder, "block_id":input.blocks[0].id,
            "property":"vital_status","value":value,"quote":quote}]}).to_string();
        let (operations, excluded) = validate(&output, &batches[0], &input).unwrap();
        assert_eq!((operations.len(), excluded), (1, 0));
        store
            .with_world(world, |database, _| {
                apply(database, &input, &operations, false)
            })
            .unwrap();
        store
            .with_world(world, |database, _| {
                database.execute(
                    "UPDATE analysis_jobs SET status='running' WHERE id=?1",
                    [&input.job_id],
                )?;
                apply(database, &input, &operations, false)
            })
            .unwrap();
    }
    let issues = store.issues(world).unwrap();
    assert_eq!(issues.len(), 1);
    assert_eq!(issues[0].candidate_quote, alive);
    assert_eq!(issues[0].previous_quote, death);
    assert_eq!(store.facts(world, None).unwrap()[0].value, "dead");
    store
        .resolve(world, issues[0].id, Resolution::Defer, "")
        .unwrap();
    assert_eq!(
        store.timeline(world).unwrap().checkpoints[1].status,
        "deferred"
    );
    store
        .resolve(
            world,
            issues[0].id,
            Resolution::Survived,
            "El médico mintió.",
        )
        .unwrap();
    let facts = store.facts(world, None).unwrap();
    assert!(facts
        .iter()
        .any(|fact| fact.value == "alive" && fact.perspective == "world_reality"));
    assert!(facts
        .iter()
        .any(|fact| fact.value == "dead" && fact.perspective == "public_report"));
    assert_eq!(
        store
            .checkpoint(world, issues[0].earlier_checkpoint_id)
            .unwrap()
            .documents[0]
            .body["content"][0]["content"][0]["text"],
        death
    );
    assert_eq!(
        store.open_registered(world).unwrap().documents[0].body["content"][0]["content"][0]["text"],
        alive
    );
}

#[test]
fn invalid_and_ambiguous_proposals_do_not_become_facts() {
    let (_directory, store, world, chapter, alder) = fixture();
    for (index, quote) in [
        "El rey Aldren cayó al bajar del carruaje.",
        "El médico aseguró que Aldren murió.",
        "Aldren no murió.",
    ]
    .into_iter()
    .enumerate()
    {
        let (_, input) = freeze(&store, world, chapter, index as i64, quote);
        let (batches, _) = input.batches();
        let output =
            json!({"schema_version":1, "facts":[{"resource_id":alder,"block_id":input.blocks[0].id,
            "property":"vital_status","value":"dead","quote":quote}]})
            .to_string();
        assert!(validate(&output, &batches[0], &input).unwrap().0.is_empty());
        assert!(validate(
            "{\"schema_version\":1,\"facts\":[],\"unexpected\":42}",
            &batches[0],
            &input
        )
        .is_err());
    }
    assert!(store.facts(world, None).unwrap().is_empty());
}

#[test]
#[ignore = "requiere Ollama local y SCRIBA_TEST_MODEL"]
fn ollama_real_veren_and_spanish_corpus() {
    tauri::async_runtime::block_on(async {
        let model = std::env::var("SCRIBA_TEST_MODEL")
            .expect("Define SCRIBA_TEST_MODEL con un modelo instalado");
        let provider = Ollama::new().unwrap();
        let model_info = provider.local_model(&model).await.unwrap();
        println!("Modelo: {} · {}", model_info.name, model_info.digest);
        let clock = std::time::Instant::now();
        let (_directory, store, world, chapter, _) = fixture();
        let veren: Value =
            serde_json::from_str(include_str!("../../tests/fixtures/veren.json")).unwrap();
        for (index, case) in veren["fragments"]
            .as_array()
            .unwrap()
            .iter()
            .take(2)
            .enumerate()
        {
            let (_, input) = freeze(
                &store,
                world,
                chapter,
                index as i64,
                case["text"].as_str().unwrap(),
            );
            let (batches, _) = input.batches();
            let response = provider
                .infer(&model, &schema(), INSTRUCTIONS, &batches[0])
                .await
                .unwrap();
            let (facts, omitted) = validate(&response, &batches[0], &input).unwrap();
            assert!(
                facts
                    .iter()
                    .any(|fact| case["expectedVitalStatus"] == fact.candidate.value),
                "Veren {index}: {response}"
            );
            store
                .with_world(world, |database, _| {
                    apply(database, &input, &facts, omitted > 0)
                })
                .unwrap();
        }
        assert_eq!(store.issues(world).unwrap().len(), 1);
        assert_eq!(store.facts(world, None).unwrap()[0].value, "dead");
        println!("Veren: 2 checkpoints procesados, contradicción registrada y estado vital previo conservado.");

        let cases: Vec<Value> =
            serde_json::from_str(include_str!("../../tests/fixtures/extraction-es.json")).unwrap();
        let resources = store.open_registered(world).unwrap().resources;
        let mut true_positive = 0;
        let mut false_positive = 0;
        let mut missed = 0;
        for (group, cases) in cases.chunks(5).enumerate() {
            let blocks = cases
                .iter()
                .enumerate()
                .map(|(index, case)| Block {
                    id: format!("case-{group}-{index}"),
                    revision_id: String::new(),
                    text: case["text"].as_str().unwrap().to_owned(),
                })
                .collect();
            let input = Input {
                job_id: String::new(),
                checkpoint_id: String::new(),
                position: 0,
                resources: resources.clone(),
                blocks,
            };
            let batch = &input.batches().0[0];
            let response = provider
                .infer(&model, &schema(), INSTRUCTIONS, batch)
                .await
                .unwrap();
            let (facts, _) = validate(&response, batch, &input).unwrap();
            for (block, case) in input.blocks.iter().zip(cases) {
                let expected = case["expected"].as_str();
                let matched = facts.iter().any(|fact| {
                    fact.candidate.block_id == block.id
                        && expected
                            .is_some_and(|value| value.eq_ignore_ascii_case(&fact.candidate.value))
                });
                true_positive += usize::from(matched);
                missed += usize::from(expected.is_some() && !matched);
                if expected.is_some() && !matched {
                    println!("Omisión en {}: {}", block.id, block.text);
                }
                false_positive += facts
                    .iter()
                    .filter(|fact| {
                        fact.candidate.block_id == block.id
                            && !expected.is_some_and(|value| {
                                value.eq_ignore_ascii_case(&fact.candidate.value)
                            })
                    })
                    .count();
            }
        }
        println!("Corpus: {} casos · {true_positive} aciertos · {false_positive} falsos positivos · {missed} omisiones · {:.1}s", cases.len(), clock.elapsed().as_secs_f64());
        assert!(true_positive > 0 && true_positive * 100 >= (true_positive + false_positive) * 95);
    });
}

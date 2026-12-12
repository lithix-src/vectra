from .models import (
    AssociativeEdge,
    Base,
    CanonicalNode,
    ConsultantNote,
    NodeSource,
    UserIntegration,
)
from .scoring import (
    CLUSTER_COSINE_THRESHOLD,
    EMBEDDING_DIM,
    compute_composite_score,
    cosine_similarity,
    deterministic_embedding_1536,
    extract_wikilinks,
)
from .age_sync import (
    DEFAULT_AGE_GRAPH,
    build_age_merge_edge_sql,
    build_age_merge_node_sql,
    sync_age_knowledge_graph,
)
from .pg_queries import execute_age_subgraph_query, find_similar_canonical_nodes
from .seed import seed_database
from .session import (
    TenantContext,
    get_engine,
    init_db_schema,
    reset_engine,
    rls_visibility_filter,
    tenant_session,
)
from .security import derive_tenant_kek_hkdf
from .vault import EncryptedEnvelope, KMSEnvelopeVault

__all__ = [
    "AssociativeEdge",
    "Base",
    "CanonicalNode",
    "ConsultantNote",
    "NodeSource",
    "UserIntegration",
    "CLUSTER_COSINE_THRESHOLD",
    "EMBEDDING_DIM",
    "compute_composite_score",
    "cosine_similarity",
    "deterministic_embedding_1536",
    "extract_wikilinks",
    "DEFAULT_AGE_GRAPH",
    "build_age_merge_edge_sql",
    "build_age_merge_node_sql",
    "execute_age_subgraph_query",
    "find_similar_canonical_nodes",
    "sync_age_knowledge_graph",
    "seed_database",
    "TenantContext",
    "get_engine",
    "init_db_schema",
    "reset_engine",
    "rls_visibility_filter",
    "tenant_session",
    "EncryptedEnvelope",
    "KMSEnvelopeVault",
    "derive_tenant_kek_hkdf",
]

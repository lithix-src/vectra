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
    "execute_age_subgraph_query",
    "find_similar_canonical_nodes",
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
